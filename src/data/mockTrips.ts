import lisbon from '../assets/images/cover_lisbon.jpg';
import kyoto from '../assets/images/cover_kyoto.jpg';
import penang from '../assets/images/cover_penang.jpg';
import { buildInitialTripsWith } from './demoSeedData';

export const COVER_IMAGES = { lisbon, kyoto, penang } as const;

export const buildInitialTrips = () => buildInitialTripsWith(COVER_IMAGES);
