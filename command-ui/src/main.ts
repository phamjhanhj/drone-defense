import './cesiumBase';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './styles.css';
import { boot } from './app';
import { loader } from './ui/loader';

boot().catch((e) => {
  console.error(e);
  loader.fail(`INITIALIZATION FAILED · ${String(e?.message || e)}`);
});
