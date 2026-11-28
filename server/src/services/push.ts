import fs from 'node:fs';
import path from 'node:path';
import * as webpush from 'web-push';
import type { Types } from 'mongoose';
import { config, DATA_DIR } from '../config.js';
import { User } from '../models/index.js';

let keys: { publicKey: string; privateKey: string } | null = null;

/** VAPID keys come from env, or are generated once and persisted to server/.data/vapid.json. */
export function initPush() {
  if (keys) return keys;
  if (config.vapid.publicKey && config.vapid.privateKey) {
    keys = { publicKey: config.vapid.publicKey, privateKey: config.vapid.privateKey };
  } else {
    const file = path.join(DATA_DIR, 'vapid.json');
    try {
      keys = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      keys = webpush.generateVAPIDKeys();
      if (!config.isTest) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(file, JSON.stringify(keys));
      }
    }
  }
  webpush.setVapidDetails(config.vapid.subject, keys!.publicKey, keys!.privateKey);
  return keys!;
}

export const vapidPublicKey = () => initPush().publicKey;

export async function sendPush(userId: Types.ObjectId, payload: { title: string; body?: string; link?: string }) {
  if (config.isTest) return;
  initPush();
  const user = await User.findById(userId).select('+pushSubscriptions settings.notify.push').lean();
  if (!user?.settings?.notify?.push || !user.pushSubscriptions?.length) return;
  const body = JSON.stringify(payload);
  for (const sub of user.pushSubscriptions) {
    try {
      await webpush.sendNotification(sub as webpush.PushSubscription, body, { TTL: 3600 });
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await User.updateOne({ _id: userId }, { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } });
      }
    }
  }
}
