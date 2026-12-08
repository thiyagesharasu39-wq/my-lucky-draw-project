require('dotenv').config();

const readline = require('node:readline');
const { Writable } = require('node:stream');
const { pool, verifyDatabaseConnection } = require('../config/db');
const { createAdminUser } = require('../services/authService');

function promptInteractive(initialName, initialEmail, initialPassword) {
  return new Promise((resolve, reject) => {
    let muted = false;
    const mutableStdout = new Writable({
      write(chunk, encoding, callback) {
        if (!muted) {
          process.stdout.write(chunk, encoding);
        }
        callback();
      },
    });

    const rl = readline.createInterface({
      input: process.stdin,
      output: mutableStdout,
      terminal: Boolean(process.stdin.isTTY),
    });

    const lineQueue = [];
    const waiters = [];
    let closed = false;

    rl.on('line', (line) => {
      if (waiters.length > 0) {
        const next = waiters.shift();
        next.resolve(line);
      } else {
        lineQueue.push(line);
      }
    });

    rl.on('close', () => {
      closed = true;
      while (waiters.length > 0) {
        const next = waiters.shift();
        next.resolve('');
      }
    });

    rl.on('error', (err) => {
      reject(err);
    });

    const readLine = (promptText, hideInput = false) =>
      new Promise((res) => {
        if (lineQueue.length > 0) {
          res(lineQueue.shift());
          return;
        }
        if (closed) {
          res('');
          return;
        }
        process.stdout.write(promptText);
        muted = hideInput;
        waiters.push({
          resolve: (val) => {
            if (hideInput) {
              muted = false;
              process.stdout.write('\n');
            }
            res(val);
          },
        });
      });

    (async () => {
      try {
        const name = initialName || (await readLine('Admin Name: '));
        const email = initialEmail || (await readLine('Admin Email: '));
        const password =
          initialPassword ||
          (await readLine('Admin Password (min 8 chars, input hidden): ', true));
        resolve({ name, email, password });
      } catch (err) {
        reject(err);
      } finally {
        rl.close();
      }
    })();
  });
}

async function run() {
  try {
    await verifyDatabaseConnection();

    let name = process.env.ADMIN_NAME;
    let email = process.env.ADMIN_EMAIL;
    let password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
      const answers = await promptInteractive(name, email, password);
      name = answers.name;
      email = answers.email;
      password = answers.password;
    }

    const user = await createAdminUser({
      name,
      email,
      password,
      role: 'admin',
    });

    console.log('Initial admin user created successfully:', {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
    });
  } catch (err) {
    console.error('Failed to create admin user:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run();
