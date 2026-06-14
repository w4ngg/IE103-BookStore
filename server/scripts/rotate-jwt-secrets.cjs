const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '..', '.env');

if (!fs.existsSync(envPath)) {
  console.error('Không tìm thấy server/.env. Hãy tạo file này từ .env.example trước.');
  process.exit(1);
}

let envContent = fs.readFileSync(envPath, 'utf8');

function setEnvironmentValue(name, value) {
  const pattern = new RegExp(`^${name}=.*$`, 'm');
  const line = `${name}=${value}`;

  if (pattern.test(envContent)) {
    envContent = envContent.replace(pattern, line);
  } else {
    envContent = `${envContent.trimEnd()}\n${line}\n`;
  }
}

setEnvironmentValue('JWT_SECRET', crypto.randomBytes(48).toString('base64url'));
setEnvironmentValue('JWT_REFRESH_SECRET', crypto.randomBytes(48).toString('base64url'));

fs.writeFileSync(envPath, envContent, { encoding: 'utf8', mode: 0o600 });
console.log('Đã xoay JWT_SECRET và JWT_REFRESH_SECRET trong server/.env.');
console.log('Các access token và refresh token cũ sẽ không còn hợp lệ sau khi server khởi động lại.');
