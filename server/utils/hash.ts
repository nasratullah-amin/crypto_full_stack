import crypto from 'crypto';

export class HashUtil {
  static async hashPassword(password: string): Promise<string> {
    try {
      // Use crypto scrypt for secure, zero-native-dependency cryptographic password hashing
      const salt = crypto.randomBytes(16).toString('hex');
      return new Promise((resolve, reject) => {
        crypto.scrypt(password, salt, 64, (err, derivedKey) => {
          if (err) return reject(err);
          resolve(`${salt}:${derivedKey.toString('hex')}`);
        });
      });
    } catch (err) {
      // Fallback
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
      return `${salt}:${hash}`;
    }
  }

  static async verifyPassword(password: string, combinedHash: string): Promise<boolean> {
    try {
      if (!combinedHash || !combinedHash.includes(':')) {
        return false;
      }
      const [salt, key] = combinedHash.split(':');
      return new Promise((resolve) => {
        crypto.scrypt(password, salt, 64, (err, derivedKey) => {
          if (err) return resolve(false);
          const keyBuffer = Buffer.from(key, 'hex');
          const match = crypto.timingSafeEqual(keyBuffer, derivedKey);
          resolve(match);
        });
      });
    } catch {
      return false;
    }
  }
}
