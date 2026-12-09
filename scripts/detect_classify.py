#!/usr/bin/env python3
"""YOLO detect -> LLM classify (OpenAI-compatible) -> annotated image.

Env:
  OPENAI_BASE_URL  (vd http://localhost:8000/v1)
  OPENAI_API_KEY
  LLM_MODEL        (model hỗ trợ vision)

Usage:
  .venv/bin/python scripts/detect_classify.py IMAGE [-o out.png] [--model ...]
"""
import argparse
import base64
import io
import json
import os
import re
import sys
from pathlib import Path

from openai import OpenAI
from PIL import Image, ImageDraw, ImageFont
from ultralytics import YOLO

CLASSES = ["drones", "birds", "planes", "Santa", "SCAIMAN (superman)"]
COLORS = {
    "drones": (230, 57, 70),
    "birds": (42, 157, 143),
    "planes": (69, 123, 157),
    "Santa": (244, 162, 97),
    "SCAIMAN (superman)": (131, 56, 236),
    "unknown": (128, 128, 128),
}

PROMPT = f"""You are an aerial-object classifier. The image is a crop of one bounding box
(id @ID@) taken from a larger photo. Classify the object into EXACTLY one of:
{', '.join(CLASSES)}.
Reply with ONLY a JSON object, no markdown:
{{"id": @ID@, "label": "<one of the classes>", "confidence": <float 0..1>}}"""


# Lớp COCO giữ lại, và nhãn gợi ý (hint) sang 5 lớp của bài toán.
# COCO không có drone nên 'kite' (diều) thường chính là drone; 'horse' thường là tuần lộc của Santa.
# person có thể là Santa hoặc Superman nên không gán hint.
COCO_TO_HINT = {
    "kite": "drones",
    "bird": "birds",
    "airplane": "planes",
    "horse": "Santa",
    "person": None,
}


def merge_nested(boxes: list, thr: float) -> list:
    """Bỏ box có conf thấp hơn nếu phần lớn diện tích của box NHỎ hơn nằm trong box kia
    (inter / min(area) > thr). NMS theo IoU không bắt được kiểu box nhỏ nằm lọt trong box lớn."""
    kept = []
    for b in sorted(boxes, key=lambda x: -x["yolo_conf"]):
        ax1, ay1, ax2, ay2 = b["bbox"]
        area_a = max(1e-6, (ax2 - ax1) * (ay2 - ay1))
        dup = False
        for k in kept:
            bx1, by1, bx2, by2 = k["bbox"]
            iw = min(ax2, bx2) - max(ax1, bx1)
            ih = min(ay2, by2) - max(ay1, by1)
            if iw <= 0 or ih <= 0:
                continue
            area_b = max(1e-6, (bx2 - bx1) * (by2 - by1))
            if iw * ih / min(area_a, area_b) > thr:
                dup = True
                break
        if not dup:
            kept.append(b)
    for i, b in enumerate(kept):  # đánh lại id
        b["id"] = i
    return kept


def detect(image: Image.Image, weights: str, conf: float, iou: float, imgsz: int,
           classes: list, merge_thr: float, agnostic: bool, augment: bool):
    model = YOLO(weights)
    name_to_id = {v: k for k, v in model.names.items()}
    ids = [name_to_id[c] for c in classes if c in name_to_id] if classes else None
    res = model.predict(image, conf=conf, iou=iou, imgsz=imgsz, classes=ids,
                        agnostic_nms=agnostic, augment=augment, verbose=False)[0]
    boxes = []
    for b in res.boxes:
        x1, y1, x2, y2 = [float(v) for v in b.xyxy[0].tolist()]
        name = res.names[int(b.cls[0])]
        boxes.append({
            "id": -1,
            "bbox": [x1, y1, x2, y2],
            "yolo_class": name,
            "yolo_conf": float(b.conf[0]),
            "hint": COCO_TO_HINT.get(name),
        })
    if merge_thr < 1:
        boxes = merge_nested(boxes, merge_thr)
    else:
        for i, b in enumerate(boxes):
            b["id"] = i
    return boxes


def crop_b64(image: Image.Image, bbox, pad: float, min_window: int = 160, out_side: int = 448) -> str:
    """Cắt cửa sổ VUÔNG có ngữ cảnh quanh box (tối thiểu min_window px), rồi phóng lên out_side.
    Box rất nhỏ (vd máy bay xa ~35px) mà cắt sát rồi phóng to sẽ vỡ nét, model nhầm drone/plane."""
    x1, y1, x2, y2 = bbox
    w, h = x2 - x1, y2 - y1
    if max(w, h) * (1 + 2 * pad) >= min_window:
        # box đủ lớn: crop sát + padding (không dùng cửa sổ vuông vì kéo vật thể bên cạnh vào ảnh)
        c = image.crop((max(0, int(x1 - w * pad)), max(0, int(y1 - h * pad)),
                        min(image.width, int(x2 + w * pad)), min(image.height, int(y2 + h * pad))))
        s = out_side / max(c.size)
        c = c.resize((max(1, int(c.width * s)), max(1, int(c.height * s))), Image.LANCZOS)
    else:
        cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
        side = min(min_window, image.width, image.height)
        left = int(min(max(0, cx - side / 2), image.width - side))  # dịch cửa sổ vào trong ảnh
        top = int(min(max(0, cy - side / 2), image.height - side))
        c = image.crop((left, top, left + side, top + side)).resize((out_side, out_side), Image.LANCZOS)
    buf = io.BytesIO()
    c.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()


def parse_json(text: str):
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise ValueError(f"no JSON in reply: {text!r}")
    return json.loads(m.group(0))


def normalize_label(label: str) -> str:
    l = label.strip().lower()
    for c in CLASSES:
        if l == c.lower():
            return c
    if "santa" in l:
        return "Santa"
    if "scaiman" in l or "superman" in l:
        return "SCAIMAN (superman)"
    for key, c in (("drone", "drones"), ("bird", "birds"), ("plane", "planes"),
                   ("airplane", "planes"), ("aircraft", "planes")):
        if key in l:
            return c
    return "unknown"


def classify(client: OpenAI, model: str, image: Image.Image, box: dict, pad: float):
    b64 = crop_b64(image, box["bbox"], pad)
    x1, y1, x2, y2 = (round(v, 1) for v in box["bbox"])
    text = PROMPT.replace("@ID@", str(box["id"])) + (
        f"\nBounding box in original image (x1,y1,x2,y2): [{x1}, {y1}, {x2}, {y2}], "
        f"image size {image.width}x{image.height}.")
    if box.get("hint"):
        text += (f"\nThe detector's weak guess is '{box['hint']}' (it can be wrong, e.g. "
                 "a drone is often mistaken for a kite or bird): verify visually.")
    resp = client.chat.completions.create(
        model=model,
        temperature=0,
        messages=[{"role": "user", "content": [
            {"type": "text", "text": text},
            {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{b64}"}},
        ]}],
    )
    data = parse_json(resp.choices[0].message.content or "")
    conf = max(0.0, min(1.0, float(data.get("confidence", 0))))
    return normalize_label(str(data.get("label", ""))), conf


CRITERIA = {
    "drones": "A multirotor drone (quadcopter/hexacopter): a compact central body with 4+ short arms, each ending in a rotor/propeller, often a camera gimbal underneath. Not a kite, not a bird, not a fixed-wing aircraft.",
    "birds": "A living bird with wings and feathers, flying or gliding.",
    "planes": "A fixed-wing airplane: ONE long straight rigid wing pair, a fuselage and tail fin, often a propeller or jet engines. Seen from far it is a tiny cross/T shape. No rotors on arms.",
    "Santa": "Santa Claus in red suit and white beard, or his sleigh and reindeer.",
    "SCAIMAN (superman)": "A flying superhero in a black suit with orange cape (SCAIMAN / Superman-like).",
}


def classify_decision(client, model: str, image: Image.Image, box: dict, pad: float):
    """Gemini Decisions API (createDecision): câu hỏi 'choice' trả về lớp, confidence
    đã hiệu chỉnh và xác suất từng lớp."""
    b64 = crop_b64(image, box["bbox"], pad)
    instr = "Classify the single main object in the image into exactly one class."
    if box.get("hint"):
        instr += (f" A weak detector guessed '{box['hint']}' (may be wrong: drones are often "
                  "mistaken for kites or birds), verify visually.")
    resp = client.decisions.create(
        model=model if model.startswith("models/") else f"models/{model}",
        input=[{"type": "image", "data": b64, "mime_type": "image/png"}],
        questions={"cls": {"type": "choice", "instructions": instr, "criteria": CRITERIA}},
    )
    ans = (resp.answers or {}).get("cls")
    if ans is None or getattr(ans, "type", None) != "choice":
        raise ValueError(f"unexpected decision answer: {ans!r}")
    return normalize_label(ans.choice), float(ans.confidence), dict(ans.probabilities)


def _rect_gap(a, b) -> float:
    """Khoảng cách Euclid giữa 2 hình chữ nhật (0 nếu chạm/chồng nhau)."""
    dx = max(0.0, max(a[0], b[0]) - min(a[2], b[2]))
    dy = max(0.0, max(a[1], b[1]) - min(a[3], b[3]))
    return (dx * dx + dy * dy) ** 0.5


def group_boxes(results: list, group_labels: set, max_gap: float, min_conf: float) -> list:
    """Gộp các box CÙNG lớp (thuộc group_labels) nằm cách nhau <= max_gap pixel thành 1 box bao
    (single-linkage). Santa + tuần lộc -> 1 box; đàn chim -> 1 box. Box conf < min_conf không
    tham gia gom nhóm để nhiễu không kéo dãn box ra xa."""
    out, by_label = [], {}
    for r in results:
        if r["label"] in group_labels and r["confidence"] >= min_conf:
            by_label.setdefault(r["label"], []).append(r)
        else:
            out.append({**r, "members": [r["id"]]})
    for label, items in by_label.items():
        parent = list(range(len(items)))

        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i

        for i in range(len(items)):
            for j in range(i + 1, len(items)):
                if _rect_gap(items[i]["bbox"], items[j]["bbox"]) <= max_gap:
                    parent[find(i)] = find(j)
        clusters = {}
        for i, it in enumerate(items):
            clusters.setdefault(find(i), []).append(it)
        for c in clusters.values():
            out.append({
                "bbox": [min(m["bbox"][0] for m in c), min(m["bbox"][1] for m in c),
                         max(m["bbox"][2] for m in c), max(m["bbox"][3] for m in c)],
                "label": label,
                "confidence": sum(m["confidence"] for m in c) / len(c),
                "count": len(c),
                "members": [m["id"] for m in c],
                "yolo_class": ",".join(sorted({m["yolo_class"] for m in c})),
                "yolo_conf": max(m["yolo_conf"] for m in c),
            })
    out.sort(key=lambda r: (r["bbox"][1], r["bbox"][0]))
    for i, r in enumerate(out):
        r["id"] = i
    return out


def draw(image: Image.Image, results: list) -> Image.Image:
    img = image.convert("RGB").copy()
    d = ImageDraw.Draw(img)
    size = max(12, img.width // 50)
    try:
        font = ImageFont.load_default(size=size)
    except TypeError:
        font = ImageFont.load_default()
    lw = max(2, img.width // 400)
    for r in results:
        color = COLORS.get(r["label"], COLORS["unknown"])
        x1, y1, x2, y2 = r["bbox"]
        d.rectangle([x1, y1, x2, y2], outline=color, width=lw)
        n = f" x{r['count']}" if r.get("count", 1) > 1 else ""
        text = f"#{r['id']} {r['label']}{n} {r['confidence']:.2f}"
        l, t, rr, bb = d.textbbox((0, 0), text, font=font)
        tw, th = rr - l, bb - t
        ty = y1 - th - 6 if y1 - th - 6 >= 0 else y1
        d.rectangle([x1, ty, x1 + tw + 8, ty + th + 6], fill=color)
        d.text((x1 + 4, ty + 2 - t), text, fill=(255, 255, 255), font=font)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("-o", "--output")
    ap.add_argument("--weights", default=str(Path(__file__).parent.parent / "models/yolo11n.pt"))
    ap.add_argument("--conf", type=float, default=0.25, help="YOLO conf threshold (hạ xuống ~0.1 để bắt vật thể nhỏ, đổi lại nhiều nhiễu)")
    ap.add_argument("--iou", type=float, default=0.5)
    ap.add_argument("--classes", default="person,bird,airplane,kite,horse",
                    help="lớp COCO giữ lại, phân tách bằng dấu phẩy; rỗng = giữ tất cả")
    ap.add_argument("--merge-thr", type=float, default=0.7,
                    help="gộp box nằm lọt trong box khác (inter/area nhỏ hơn > thr); 1 = tắt")
    ap.add_argument("--no-agnostic", action="store_true", help="tắt NMS xuyên lớp")
    ap.add_argument("--augment", action="store_true", help="test-time augmentation")
    ap.add_argument("--imgsz", type=int, default=1280)
    ap.add_argument("--pad", type=float, default=0.3, help="tỉ lệ padding quanh box khi crop gửi LLM")
    ap.add_argument("--llm-model", default=os.getenv("LLM_MODEL"))
    ap.add_argument("--base-url", default=os.getenv("OPENAI_BASE_URL"))
    ap.add_argument("--min-conf", type=float, default=0.8,
                    help="bỏ (không vẽ, không gom nhóm) box có confidence của Gemini nhỏ hơn ngưỡng này; 0 = giữ tất cả")
    ap.add_argument("--group", default="birds,Santa",
                    help="các lớp sẽ gộp các box gần nhau thành 1 box (rỗng = tắt)")
    ap.add_argument("--group-gap", type=float, default=0.08,
                    help="khoảng cách tối đa giữa 2 box để gộp, tính theo tỉ lệ chiều rộng ảnh")
    ap.add_argument("--group-min-conf", type=float, default=0.5,
                    help="chỉ gộp các box có confidence >= ngưỡng này")
    ap.add_argument("--backend", choices=["auto", "decision", "openai"], default="auto",
                    help="decision = google-genai decisions API; auto: model có 'decision' trong tên")
    a = ap.parse_args()

    if not a.llm_model:
        sys.exit("Thiếu model: đặt LLM_MODEL hoặc --llm-model")
    src = Path(a.image)
    out = Path(a.output) if a.output else src.with_name(src.stem + "_annotated.png")

    image = Image.open(src).convert("RGB")
    classes = [c.strip() for c in a.classes.split(",") if c.strip()]
    boxes = detect(image, a.weights, a.conf, a.iou, a.imgsz, classes,
                   a.merge_thr, not a.no_agnostic, a.augment)
    print(f"YOLO: {len(boxes)} box")

    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or os.getenv("OPENAI_API_KEY", "none")
    backend = a.backend if a.backend != "auto" else ("decision" if "decision" in a.llm_model else "openai")
    if backend == "decision":
        from google import genai
        # SDK mặc định gọi /v1/decisions (404); model decision chỉ có ở /v1beta
        client = genai.Client(api_key=api_key,
                              http_options=genai.types.HttpOptions(api_version="v1beta"))
        run = classify_decision
    else:
        client = OpenAI(base_url=a.base_url, api_key=api_key)
        run = lambda *args: (*classify(*args), None)  # noqa: E731
    print(f"Backend: {backend}, model: {a.llm_model}")
    results = []
    for b in boxes:
        try:
            label, conf, probs = run(client, a.llm_model, image, b, a.pad)
        except Exception as e:  # không dừng cả ảnh vì 1 box lỗi
            print(f"  box {b['id']}: LLM lỗi: {type(e).__name__}: {str(e)[:200]}", file=sys.stderr)
            label, conf, probs = b.get("hint") or "unknown", 0.0, None
        results.append({**b, "label": label, "confidence": conf, "probabilities": probs})
        top = ""
        if probs:
            top = " | " + ", ".join(f"{k.split()[0]}={v:.2f}" for k, v in sorted(probs.items(), key=lambda x: -x[1])[:3])
        # det= là id gốc từ YOLO, KHÔNG phải id trên ảnh (id ảnh được đánh lại sau khi gom nhóm)
        print(f"  det={b['id']} label={label} confidence={conf:.2f} "
              f"(yolo: {b['yolo_class']} {b['yolo_conf']:.2f}){top}")

    dropped = [r for r in results if r["confidence"] < a.min_conf]
    if dropped:
        results = [r for r in results if r["confidence"] >= a.min_conf]
        print(f"Bỏ {len(dropped)} box có confidence < {a.min_conf}: " +
              ", ".join(f"det={r['id']}({r['label']} {r['confidence']:.2f})" for r in dropped))

    group = {g.strip() for g in a.group.split(",") if g.strip()}
    if group:
        n0 = len(results)
        results = group_boxes(results, group, a.group_gap * image.width, a.group_min_conf)
        print(f"Gom nhóm: {n0} box -> {len(results)} box")

    print("Kết quả cuối (id = số trên ảnh; det = id gốc YOLO ở log trên):")
    for r in results:
        n = f" x{r['count']}" if r.get("count", 1) > 1 else ""
        src = f" <- det={r['members']}" if group else ""
        print(f"  id={r['id']} {r['label']}{n} conf={r['confidence']:.2f} "
              f"bbox={[round(v) for v in r['bbox']]}{src}")

    annotated = draw(image, results)
    # 2 cột: ảnh gốc bên trái, ảnh đã vẽ bên phải
    canvas = Image.new("RGB", (image.width * 2, image.height))
    canvas.paste(image, (0, 0))
    canvas.paste(annotated, (image.width, 0))
    canvas.save(out)
    out.with_suffix(".json").write_text(json.dumps(results, indent=2, ensure_ascii=False))
    print(f"Đã lưu {out} và {out.with_suffix('.json')}")


if __name__ == "__main__":
    main()
