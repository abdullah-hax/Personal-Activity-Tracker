import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.personal.activitytracker',
  appName: 'Activity Tracker',
  webDir: 'dist',
  plugins: {
    CapacitorSQLite: {
      androidIsEncryption: false,
      androidBiometric: { biometricAuth: false, biometricTitle: '', biometricSubTitle: '', biometricDescription: '' },
    },
  },
};

export default config;
