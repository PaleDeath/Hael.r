import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useArt } from '../field/art';
import type { Figure } from '../field/figures';
import Page from '../page/Page';
import { catalogue, home } from './library';
import './brain-training.css';

const links = [
  ['Today', home],
  ['All games', catalogue()],
  ['Progress', home + '/progress'],
] as const;

interface Props {
  current?: (typeof links)[number][0];
  name?: string;
  figure?: Figure;
  children: ReactNode;
}

export function Training({ current, name, figure = 'puzzle', children }: Props) {
  useArt({
    figure, training: true, x: 0.47, y: 0.025,
    scale: figure === 'letters' ? 0.85 : figure === 'tiles' || figure === 'puzzle' ? 0.92 : 1,
  });

  return (
    <Page name={name ?? 'Brain training'}>
      <div className="bt">
        {current && (
          <nav className="bt-nav" aria-label="Brain training">
            {links.map(([label, url]) => (
              <Link key={url} to={url} aria-current={label === current ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>
        )}
        {children}
      </div>
    </Page>
  );
}
