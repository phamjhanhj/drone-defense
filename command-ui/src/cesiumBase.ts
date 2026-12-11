// Phải import trước mọi module dùng Cesium: báo cho Cesium nơi chứa Workers/Assets/Widgets.
declare const CESIUM_BASE_URL: string;
(window as unknown as { CESIUM_BASE_URL: string }).CESIUM_BASE_URL = new URL(CESIUM_BASE_URL, document.baseURI).href;
export {};
