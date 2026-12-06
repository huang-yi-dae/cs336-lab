import { useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { LabPage } from './pages/LabPage';
import { SourceMapPage } from './pages/SourceMapPage';

function useHashRoute(): string {
  const [hash, setHash] = useState(() => (typeof window !== 'undefined' ? window.location.hash : '') || '#/');
  useEffect(() => {
    const on = () => setHash(window.location.hash || '#/');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

const LABS = [
  { id: 'a1', name: 'A1 Basics' },
  { id: 'a2', name: 'A2 Systems' },
  { id: 'a3', name: 'A3 Scaling' },
  { id: 'a4', name: 'A4 Data' },
  { id: 'a5', name: 'A5 Alignment' },
];

export default function App() {
  const hash = useHashRoute();
  const navigate = (path: string) => {
    window.location.hash = path;
  };

  let page;
  let isLab = false;
  if (hash.startsWith('#/lab/')) {
    const labId = hash.slice('#/lab/'.length);
    page = <LabPage labId={labId} navigate={navigate} />;
    isLab = true;
  } else if (hash.startsWith('#/source-map')) {
    page = <SourceMapPage navigate={navigate} />;
  } else {
    page = <HomePage navigate={navigate} />;
  }

  return (
    <div>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <a className="brand" href="#/">
            <span className="dot" />
            CS336 LAB
          </a>
          <nav className="topnav">
            <a href="#/" className={!isLab && !hash.startsWith('#/source-map') ? 'active' : ''}>首页</a>
            {LABS.map((l) => (
              <a key={l.id} href={`#/lab/${l.id}`} className={hash === `#/lab/${l.id}` ? 'active' : ''}>
                {l.name}
              </a>
            ))}
            <a href="#/source-map" className={hash.startsWith('#/source-map') ? 'active' : ''}>源码映射</a>
          </nav>
          <div className="right">
            <span>
              <span className="led" /> SIM ONLINE
            </span>
            <span>STANFORD CS336 · SPRING 2026</span>
          </div>
        </div>
      </header>
      <main>{page}</main>
    </div>
  );
}
