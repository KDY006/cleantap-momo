import type { CapacitorConfig } from '@capacitor/cli';

const appOrigin = process.env.CLEANTAP_MOBILE_ORIGIN;
if (!appOrigin) {
  throw new Error('Set CLEANTAP_MOBILE_ORIGIN to the HTTPS origin of your web deployment.');
}

const origin = new URL(appOrigin);
if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`) {
  throw new Error('CLEANTAP_MOBILE_ORIGIN must be an HTTPS origin without paths or credentials.');
}

const config: CapacitorConfig = {
  appId: 'vn.cleantap.elder',
  appName: 'Chạm An Tâm',
  webDir: 'public',
  server: { url: origin.origin, appStartPath: '/elder', errorPath: 'offline.html' },
  android: { allowMixedContent: false, backgroundColor: '#faf9f6' },
};

export default config;
