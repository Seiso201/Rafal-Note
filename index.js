import express from "express";
import bodyParser from "body-parser";
import pg from "pg";

const app = express();
const port = 3000;

const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "booknote",
  password: "postgres1234",
  port: 5433,
});

db.connect();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

let allbooks = []; // อาเรย์รับค่าหนังสือทั้งหมดแสดงหน้าแรก

/// ฟังก์ชัน sort ข้อมูล หน้าแรก
async function sortbyRating() {
  try {
    const result = await db.query("SELECT * FROM books ORDER BY rating DESC");
    allbooks = result.rows;
  } catch (err) {
    console.log(err);
  }
}

async function sortbyTitle() {
  try {
    const result = await db.query("SELECT * FROM books ORDER BY title ASC");
    allbooks = result.rows;
  } catch (err) {
    console.log(err);
  }
}

async function sortbyDate() {
  try {
    const result = await db.query(
      "SELECT * FROM books ORDER BY date_read DESC"
    );
    allbooks = result.rows;
  } catch (err) {
    console.log(err);
  }
}

/// 1.api แสดงหน้าแรก
app.get("/", async (req, res) => {
    const sortBy = req.query.sort;
    if (sortBy == "rating" || sortBy == undefined) {
      await sortbyRating();
    } else if (sortBy == "date_read") {
      await sortbyDate();
    } else if (sortBy == "title") {
      await sortbyTitle();
    }

    console.log(sortBy)
    res.render("index.ejs", {
      books: allbooks,
  });
});

/// 2.api แสดงข้อมูลหนังสือแต่ละเล่ม และโน๊ต
app.get("/book/:id", async (req, res) => {
    const id = req.params.id;
    const result_book = await db.query(`SELECT * FROM books WHERE id = ${id}`);
    const book = result_book.rows[0];

    const result_note = await db.query(`SELECT * FROM notes WHERE book_id = ${id}`
  );
  const note = result_note.rows[0];

  res.render("note.ejs", {
    book: book,
    note: note,
  });
});

/// 3.api สำหรับไปหน้า form
app.get("/form", (req, res) => {
  res.render("form.ejs", { book: null, note: null });
});

/// 4.api สำหรับ สร้างหนังสือและโน๊ตใหม่
app.post("/new", async (req, res) => {
  const data = req.body;
  // สร้างข้อมูลบน books db
  const bookId = await db.query(
    "INSERT INTO books (title, rating, comment, date_read, isbn) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [data.title, data.rating, data.comment, data.date_read, data.isbn]
  );

  // สร้างข้อมูลบน notes db
  await db.query("INSERT INTO notes (text, book_id) VALUES ($1, $2)", [
    data.note,
    bookId.rows[0].id,
  ]);
  res.redirect("/");
});

/// 4.api สำหรับดึงข้อมูลมาเพื่อแก้ไขข้อมูลหนังสือแต่ละเล่ม
app.get("/edit/:id", async (req, res) => {
  const id = req.params.id;
   // ดึงข้อมูลจาก books db
  const result_book = await db.query(`SELECT * FROM books WHERE id = ${id}`);
  const book = result_book.rows[0];

  // ดึงข้อมูลจาก notes db
  const result_note = await db.query(`SELECT text FROM notes WHERE book_id = ${id}`);
  const note = result_note.rows[0];

  console.log(book, note)
  res.render("form.ejs", { book: book, note: note });
});

/// 5.api สำหรับอัพเดทข้อมูลหรังสือแต่ละเล่ม
app.post("/edited/:id", async (req, res) => {
  const id = req.params.id;
  const data = req.body;

  // อัพเดตข้อมูลบน books db
  await db.query(
    `UPDATE books SET title = $1, rating = $2, comment = $3, date_read = $4, isbn = $5 WHERE id = ${id}`,
    [data.title, data.rating, data.comment, data.date_read, data.isbn]
  );

  // อัพเดตข้อมูลบน notes db
  await db.query(`UPDATE notes SET text = $1 WHERE id = ${id}`, [data.note]);

  res.redirect(`/book/${id}`);
});


/// 6.api สำหรับลบหนังสือ
app.post("/delete/:id", async (req, res) => {
  const id = req.params.id

  // ต้องลบข้อมูลจาก notes ก่อน เพราะ FK มาจาก books
  await db.query(`DELETE FROM notes WHERE book_id = ${id}`)
  await db.query(`DELETE FROM books WHERE id = ${id}`)

  res.redirect("/");
});


/// สำหรับเช็คต่อ server
app.listen(port, () => {
  console.log(`server connecting to port ${port}`);
});