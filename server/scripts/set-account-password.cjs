const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config();

const phone = process.argv[2]?.trim();

if (!phone || !/^(0[35789])\d{8}$/.test(phone)) {
  console.error('Cách dùng: npm run account:set-password -- <so-dien-thoai>');
  process.exit(1);
}

function readHiddenPassword(prompt) {
  if (!process.stdin.isTTY) {
    return Promise.resolve(process.env.ACCOUNT_NEW_PASSWORD || '');
  }

  return new Promise(resolve => {
    let value = '';
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.setEncoding('utf8');
    process.stdin.resume();

    const cleanup = () => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener('data', onData);
      process.stdout.write('\n');
    };

    const onData = character => {
      if (character === '\u0003') {
        cleanup();
        process.exit(130);
      }

      if (character === '\r' || character === '\n') {
        cleanup();
        resolve(value);
        return;
      }

      if (character === '\b' || character === '\u007f') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
        return;
      }

      value += character;
      process.stdout.write('*');
    };

    process.stdin.on('data', onData);
  });
}

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Thiếu MONGODB_URI trong server/.env');
  }

  const password = await readHiddenPassword('Mật khẩu mới: ');
  if (password.length < 12) {
    throw new Error('Mật khẩu mới phải có ít nhất 12 ký tự');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const passwordHash = await bcrypt.hash(password, 12);
  const result = await mongoose.connection.db.collection('users').updateOne(
    { phone },
    {
      $set: { passwordHash },
      $unset: { refreshToken: '' },
    }
  );

  if (result.matchedCount !== 1) {
    throw new Error('Không tìm thấy tài khoản');
  }

  const maskedPhone = `${phone.slice(0, 3)}*****${phone.slice(-2)}`;
  console.log(`Đã đổi mật khẩu và thu hồi refresh token của ${maskedPhone}.`);
}

main()
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
