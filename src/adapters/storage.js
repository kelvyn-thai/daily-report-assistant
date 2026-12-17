import { defaultConfig, migrate, pickKnown, validateConfig, withDefaults } from '../config.js';

export function configStore({ db, userId }) {
  const doc = () => db.doc(`data/users/${userId}/config`);
  let backup = null;
  return {
    load: async () => {
      const snap = await doc().get();
      if (!snap.exists) return { config: null };
      const raw = snap.data();
      if (raw.version !== 1 && raw.version !== 2) return { config: null, tooNew: raw.version > 2, raw: undefined };
      const config = withDefaults(pickKnown(migrate(raw)));
      const { ok, errors } = validateConfig(config);
      if (!ok) return { config: null, invalid: errors };
      if (raw.version === 1) backup = raw;
      if (raw.schedule?.submit !== 'auto') return { config };
      config.schedule.enabled = false;
      config.schedule.setupConfirmedAt = null;
      return { config, autoSubmitRetired: true };
    },
    save: async (config) => {
      const { ok, errors } = validateConfig(config);
      if (!ok) throw new Error(`invalid_config: ${errors.join('; ')}`);
      if (backup) {
        const saved = db.doc(`data/users/${userId}/config-v1-backup`);
        if (!(await saved.get()).exists) await saved.set(backup);
        backup = null;
      }
      await doc().set(config);
    },
    reset: async () => {
      backup = null;
      await doc().delete();
      await db.doc(`data/users/${userId}/config-v1-backup`).delete();
      await db.doc(`data/users/${userId}/jira-options`).delete();
    },
    defaults: defaultConfig,
  };
}

export function optionsStore({ db, userId }) {
  const doc = () => db.doc(`data/users/${userId}/jira-options`);
  return {
    load: async () => {
      const snap = await doc().get();
      return snap.exists ? snap.data() : null;
    },
    save: (entry) => doc().set(entry),
  };
}
