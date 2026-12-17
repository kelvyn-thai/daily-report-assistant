import { defaultConfig, pickKnown, validateConfig, withDefaults } from '../config.js';

export function configStore({ db, userId }) {
  const doc = () => db.doc(`data/users/${userId}/config`);
  return {
    load: async () => {
      const snap = await doc().get();
      if (!snap.exists) return { config: null };
      const raw = snap.data();
      if (raw.version !== 1) return { config: null, tooNew: raw.version > 1, raw: undefined };
      const config = withDefaults(pickKnown(raw));
      const { ok, errors } = validateConfig(config);
      return ok ? { config } : { config: null, invalid: errors };
    },
    save: async (config) => {
      const { ok, errors } = validateConfig(config);
      if (!ok) throw new Error(`invalid_config: ${errors.join('; ')}`);
      await doc().set(config);
    },
    reset: () => doc().delete(),
    defaults: defaultConfig,
  };
}
