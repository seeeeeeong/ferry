import './styles.css';

import { mountBench } from './features/bench/bench-view';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  mountBench(root);
}
