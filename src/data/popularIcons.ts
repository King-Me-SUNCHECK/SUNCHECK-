import cyberFoxImg from '../assets/images/pop_cyber_fox_1796555481800.jpg';
import cosmicAstroImg from '../assets/images/pop_cosmic_astro_1796555481864.jpg';
import lofiCatImg from '../assets/images/pop_lofi_cat_1796555482523.jpg';
import arcadeVisorImg from '../assets/images/pop_arcade_visor_1796555483053.jpg';
import sunsetWaveImg from '../assets/images/pop_sunset_wave_1796555493851.jpg';
import vinylDjImg from '../assets/images/pop_vinyl_dj_1796555494965.jpg';
import crystalOrbImg from '../assets/images/pop_crystal_orb_1796555494560.jpg';
import animeSparkImg from '../assets/images/pop_anime_spark_1796555495746.jpg';

export interface PopularSocialIcon {
  id: string;
  label: string;
  category: string;
  src: string;
}

export const POPULAR_SOCIAL_ICONS: PopularSocialIcon[] = [
  { id: 'cyber-fox', label: 'Cyber Fox', category: 'Gaming', src: cyberFoxImg },
  { id: 'cosmic-horizon', label: 'Cosmic Horizon', category: 'Sci-Fi', src: cosmicAstroImg },
  { id: 'lofi-cat', label: 'Lo-Fi Cat', category: 'Music', src: lofiCatImg },
  { id: 'arcade-visor', label: 'Arcade Visor', category: 'Retro', src: arcadeVisorImg },
  { id: 'sunset-wave', label: 'Sunset Wave', category: 'Synth', src: sunsetWaveImg },
  { id: 'vinyl-ring', label: 'Vinyl Ring', category: 'DJ', src: vinylDjImg },
  { id: 'crystal-prism', label: 'Crystal Prism', category: '3D Art', src: crystalOrbImg },
  { id: 'street-spark', label: 'Street Spark', category: 'Anime', src: animeSparkImg },
];
