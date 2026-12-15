const base = 'http://localhost:3000/api/v1';
const res = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'hrmsystem.ops@gmail.com', password: 'Test123!' }) });
console.log(res.status, await res.text());
