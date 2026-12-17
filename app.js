const sample = `# Основные настройки сервера
NODE_ENV=production
PORT=3000
appName=MyService
BACKUP_PORT=70000

# Сеть и контакты
API_URL=https://api.myapp.ru
WRONG_URL=ftp://files.local
ADMIN_EMAIL=dev@company.ru
SUPPORT_EMAIL=broken-mail@site

# Секреты и ключи
JWT_SECRET=Str0ng!Pass99
DB_PASSWORD=qwerty
STRIPE_API_KEY="Sk_Live_987654321"
NODE_ENV=staging
BROKEN LINE WITHOUT EQUALS`;

const source = document.querySelector('#source');
const showErrors = document.querySelector('#errors');
const output = document.querySelector('#result-text');
const status = document.querySelector('#message');
const secretKey = /(?:SECRET|PASSWORD|TOKEN|KEY)$/;
const webAddress = /^https?:\/\/(?:localhost|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,})(?::\d+)?(?:[/?#][^\s]*)?$/i;
const emailAddress = /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
let records = [];

function checkEntry(key, value) {
  const problems = [];
  if (!/^[A-Z][A-Z0-9_]*$/.test(key)) problems.push('Ключ должен быть в UPPER_SNAKE_CASE');
  if (!value) return [...problems, 'Пустое значение'];
  if (/PORT$/.test(key) && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)) {
    problems.push('Порт должен быть целым числом от 1 до 65535');
  }
  if (/URL$/.test(key) && (!webAddress.test(value) || !URL.canParse(value))) problems.push('Ожидается HTTP(S)-адрес');
  if (/EMAIL/.test(key) && !emailAddress.test(value)) problems.push('Неверный формат email');
  if (secretKey.test(key) && !/^(?=\S{10,}$)(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).+$/.test(value)) {
    problems.push('Слабый секрет: нужны 10 символов, строчная, заглавная и цифра, без пробелов');
  }
  return problems;
}

function analyze(text) {
  const known = new Set();
  const rows = [];
  for (const [index, raw] of text.split(/\r\n|\n|\r/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const fields = /^(?<key>[^=]+)=(?<value>.*)$/.exec(line)?.groups;
    if (!fields?.key.trim()) {
      rows.push({ line: index + 1, key: '—', value: raw, problems: ['Синтаксическая ошибка'], syntax: true });
      continue;
    }
    const key = fields.key.trim();
    const value = fields.value.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
    const problems = checkEntry(key, value);
    if (known.has(key)) problems.push('Дубликат ключа');
    known.add(key);
    rows.push({ line: index + 1, key, value, problems });
  }
  return rows;
}

function paint() {
  const bad = records.filter(record => record.problems.length);
  const malformed = bad.filter(record => record.syntax).length;
  document.querySelector('#stats').textContent =
    `Строк с настройками: ${records.length} · Валидных: ${records.length - bad.length} · С ошибками: ${bad.length} · Синтаксис: ${malformed}`;
  const list = document.createDocumentFragment();
  for (const record of showErrors.checked ? bad : records) {
    const row = document.createElement('tr');
    if (record.problems.length) row.className = 'bad';
    for (const value of [record.line, record.key, record.value || '—', record.problems.join('; ') || 'Валидно']) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    list.append(row);
  }
  document.querySelector('#results').replaceChildren(list);
}

function template(text) {
  return text
    .replace(/^((?![ \t]*#)[^=\r\n]*(?:SECRET|PASSWORD|TOKEN|KEY)[ \t]*=)[^\r\n]*/gim, '$1CHANGE_ME')
    .replace(/^((?![ \t]*#|[^=\r\n]*(?:SECRET|PASSWORD|TOKEN|KEY)[ \t]*=)[^=\r\n]*EMAIL[^=\r\n]*=)[^\r\n]*/gim, '$1admin@example.com');
}

document.querySelector('#sample').addEventListener('click', () => { source.value = sample; });
document.querySelector('#inspect').addEventListener('click', () => {
  records = analyze(source.value);
  paint();
});
showErrors.addEventListener('change', paint);
document.querySelector('#build').addEventListener('click', () => {
  output.textContent = template(source.value);
  status.textContent = '';
  document.querySelector('#export').hidden = false;
});
document.querySelector('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.textContent);
    status.textContent = 'Скопировано';
  } catch {
    status.textContent = 'Буфер обмена недоступен. Можно скачать файл.';
  }
});
document.querySelector('#download').addEventListener('click', () => {
  const link = document.createElement('a');
  const address = URL.createObjectURL(new Blob([output.textContent], { type: 'text/plain;charset=utf-8' }));
  link.href = address;
  link.download = '.env.example';
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
  status.textContent = 'Запрошено скачивание .env.example';
});
paint();
