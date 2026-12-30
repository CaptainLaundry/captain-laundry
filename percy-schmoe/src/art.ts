import bgBack from '../assets/bg-backroom.webp';
import bgLaundry from '../assets/bg-laundromat.webp';
import bgParking from '../assets/bg-parking.webp';
import bgVents from '../assets/bg-vents.webp';
import captainUrl from '../assets/captain.webp';
import outroUrl from '../assets/outro-driver.webp';
import percyDashUrl from '../assets/percy-dash.webp';
import percyPortraitUrl from '../assets/percy-portrait.webp';
import percyStandUrl from '../assets/percy-stand.webp';
import schmoeCrouchUrl from '../assets/schmoe-crouch.webp';
import schmoePortraitUrl from '../assets/schmoe-portrait.webp';
import schmoeScaredUrl from '../assets/schmoe-scared.webp';
import schmoeStandUrl from '../assets/schmoe-stand.webp';
import titleUrl from '../assets/title.webp';
import type { BgId } from './levels';

export interface Art {
  title: HTMLImageElement;
  outro: HTMLImageElement;
  captain: HTMLImageElement;
  percyStand: HTMLImageElement;
  percyDash: HTMLImageElement;
  percyPortrait: HTMLImageElement;
  schmoeStand: HTMLImageElement;
  schmoeScared: HTMLImageElement;
  schmoeCrouch: HTMLImageElement;
  schmoePortrait: HTMLImageElement;
  bg: Record<BgId, HTMLImageElement>;
}

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load ' + src));
    img.src = src;
  });
}

export async function loadArt(): Promise<Art> {
  const [
    title,
    outro,
    captain,
    percyStand,
    percyDash,
    percyPortrait,
    schmoeStand,
    schmoeScared,
    schmoeCrouch,
    schmoePortrait,
    parking,
    laundromat,
    backroom,
    vents,
  ] = await Promise.all([
    load(titleUrl),
    load(outroUrl),
    load(captainUrl),
    load(percyStandUrl),
    load(percyDashUrl),
    load(percyPortraitUrl),
    load(schmoeStandUrl),
    load(schmoeScaredUrl),
    load(schmoeCrouchUrl),
    load(schmoePortraitUrl),
    load(bgParking),
    load(bgLaundry),
    load(bgBack),
    load(bgVents),
  ]);
  return {
    title,
    outro,
    captain,
    percyStand,
    percyDash,
    percyPortrait,
    schmoeStand,
    schmoeScared,
    schmoeCrouch,
    schmoePortrait,
    bg: { parking, laundromat, backroom, vents },
  };
}
