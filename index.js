const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
app.use(express.urlencoded({ extended: false }));

// DB 주소는 코드에 적지 않고 환경변수에서 읽습니다.
let clientPromise;
async function diaries() {
  if (!clientPromise) {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI 환경변수가 없습니다.');
    clientPromise = new MongoClient(process.env.MONGODB_URI).connect().catch((err) => {
      clientPromise = undefined; // 실패하면 다음 요청에서 다시 연결
      throw err;
    });
  }
  return (await clientPromise).db('diary').collection('diaries');
}

// 입력값의 HTML 특수문자를 바꿔 스크립트 삽입(XSS)을 막습니다.
const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const page = (title, body) => `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 16px; }
  input, textarea { width: 100%; box-sizing: border-box; padding: 8px; margin-bottom: 12px; font: inherit; }
  button, .btn { padding: 8px 14px; border: 1px solid #888; border-radius: 6px; background: #f4f4f4; color: #000; text-decoration: none; cursor: pointer; font-size: 14px; }
  article { border: 1px solid #ddd; border-radius: 8px; padding: 12px; margin: 12px 0; }
  p.content { white-space: pre-wrap; }
  form.inline { display: inline; }
</style>
</head>
<body>
<h1><a href="/" style="color:inherit;text-decoration:none">📔 나의 일기장</a></h1>
${body}
</body>
</html>`;

const form = (action, diary = {}) => `
<form method="post" action="${action}">
  <input type="date" name="date" value="${escapeHtml(diary.date)}" required>
  <input name="title" placeholder="제목" maxlength="100" value="${escapeHtml(diary.title)}" required>
  <textarea name="content" rows="10" placeholder="내용" required>${escapeHtml(diary.content)}</textarea>
  <button>저장</button> <a class="btn" href="/">취소</a>
</form>`;

const read = (body = {}) => ({
  date: String(body.date || ''),
  title: String(body.title || '').trim(),
  content: String(body.content || '').trim(),
});
const isValid = (d) => d.date && d.title && d.content;

// 잘못된 id는 404
app.param('id', (req, res, next, id) => {
  if (!ObjectId.isValid(id)) return res.status(404).send(page('없음', '<p>일기를 찾을 수 없습니다.</p>'));
  req.diaryId = new ObjectId(id);
  next();
});

// 목록
app.get('/', async (req, res) => {
  const list = await (await diaries()).find().sort({ date: -1, _id: -1 }).toArray();
  const items = list.map((d) => `
<article>
  <small>${escapeHtml(d.date)}</small>
  <h2>${escapeHtml(d.title)}</h2>
  <p class="content">${escapeHtml(d.content)}</p>
  <a class="btn" href="/edit/${d._id}">수정</a>
  <form class="inline" method="post" action="/delete/${d._id}" onsubmit="return confirm('삭제할까요?')">
    <button>삭제</button>
  </form>
</article>`).join('');
  res.send(page('일기 목록', `<a class="btn" href="/write">✏️ 일기 쓰기</a>${items || '<p>아직 일기가 없습니다.</p>'}`));
});

// 쓰기
app.get('/write', (req, res) => res.send(page('일기 쓰기', form('/write'))));
app.post('/write', async (req, res) => {
  const diary = read(req.body);
  if (!isValid(diary)) return res.status(400).send(page('오류', '<p>모든 칸을 입력하세요.</p>'));
  await (await diaries()).insertOne(diary);
  res.redirect('/');
});

// 수정
app.get('/edit/:id', async (req, res) => {
  const diary = await (await diaries()).findOne({ _id: req.diaryId });
  if (!diary) return res.status(404).send(page('없음', '<p>일기를 찾을 수 없습니다.</p>'));
  res.send(page('일기 수정', form(`/edit/${diary._id}`, diary)));
});
app.post('/edit/:id', async (req, res) => {
  const diary = read(req.body);
  if (!isValid(diary)) return res.status(400).send(page('오류', '<p>모든 칸을 입력하세요.</p>'));
  await (await diaries()).updateOne({ _id: req.diaryId }, { $set: diary });
  res.redirect('/');
});

// 삭제
app.post('/delete/:id', async (req, res) => {
  await (await diaries()).deleteOne({ _id: req.diaryId });
  res.redirect('/');
});

// 오류 처리 (접속 정보가 화면에 노출되지 않게 함)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send(page('오류', '<p>서버 오류가 발생했습니다. 로그를 확인하세요.</p>'));
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`http://localhost:${port}`));
}

module.exports = app;
