/**
 * The real DialKit, loaded only by `next dev`. Nothing outside this folder
 * should import it directly: `./index.ts` and `./DialKitRoot.tsx` reach it
 * behind a NODE_ENV check, so production builds never bundle it or its CSS.
 */
import 'dialkit/styles.css';
import './overrides.css';

export { useDialKit, DialRoot } from 'dialkit';
