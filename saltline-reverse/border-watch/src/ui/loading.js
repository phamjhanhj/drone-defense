// Asset loading bar shown before TITLE. Styles live in hud.css (.bw-loading).
export function createLoading(parent = document.body) {
  const root = document.createElement('div');
  root.className = 'bw-loading';
  root.innerHTML = '<div class="bw-lbox"><div class="bw-lh"><span>LOADING ASSETS</span><span class="bw-lpct">0%</span></div>'
    + '<div class="bw-lbar"><i></i></div><div class="bw-lsub">&nbsp;</div></div>';
  parent.appendChild(root);
  const pct = root.querySelector('.bw-lpct'), bar = root.querySelector('i'), sub = root.querySelector('.bw-lsub');
  return {
    set({ done, total, id }) {
      const f = total ? done / total : 1;
      pct.textContent = `${Math.round(f * 100)}%`;
      bar.style.transform = `scaleX(${f.toFixed(3)})`;
      sub.textContent = id ? `${done}/${total}  ${id}` : `${done}/${total}`;
    },
    done(instant = false) {
      if (instant) { root.remove(); return; }
      root.classList.add('bw-lfade'); setTimeout(() => root.remove(), 450);
    },
  };
}
