const express = require("express");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = process.env.PORT || 3000;
const db = new sqlite3.Database(path.join(__dirname, "perpustakaan.db"));

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const run = (sql, params=[]) => new Promise((resolve,reject) =>
  db.run(sql, params, function(err){ if(err) reject(err); else resolve({id:this.lastID, changes:this.changes}); }));
const all = (sql, params=[]) => new Promise((resolve,reject) =>
  db.all(sql, params, (err,rows)=>err?reject(err):resolve(rows)));
const get = (sql, params=[]) => new Promise((resolve,reject) =>
  db.get(sql, params, (err,row)=>err?reject(err):resolve(row)));

async function init(){
  await run(`CREATE TABLE IF NOT EXISTS books(
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT NOT NULL,
    category TEXT NOT NULL, year INTEGER NOT NULL, stock INTEGER NOT NULL DEFAULT 0,
    cover TEXT NOT NULL DEFAULT '')`);
  await run(`CREATE TABLE IF NOT EXISTS borrow_queue(
    id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL, borrower TEXT NOT NULL,
    requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, status TEXT NOT NULL DEFAULT 'waiting',
    FOREIGN KEY(book_id) REFERENCES books(id))`);
  await run(`CREATE TABLE IF NOT EXISTS loans(
    id INTEGER PRIMARY KEY AUTOINCREMENT, book_id INTEGER NOT NULL, borrower TEXT NOT NULL,
    borrowed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, returned_at TEXT,
    FOREIGN KEY(book_id) REFERENCES books(id))`);
  await run(`CREATE TABLE IF NOT EXISTS activities(
    id INTEGER PRIMARY KEY AUTOINCREMENT, activity TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  const count = await get("SELECT COUNT(*) AS n FROM books");
  if(count.n===0){
    const seed=[
      ["Laut Bercerita","Leila S. Chudori","Fiksi",2017,5,"https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=700&q=85"],
      ["Atomic Habits","James Clear","Pengembangan Diri",2018,4,"https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=700&q=85"],
      ["Bumi Manusia","Pramoedya Ananta Toer","Fiksi",1980,3,"https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=700&q=85"],
      ["Filosofi Teras","Henry Manampiring","Pengembangan Diri",2018,6,"https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=700&q=85"],
      ["Sapiens","Yuval Noah Harari","Sejarah",2011,2,"https://images.unsplash.com/photo-1513001900722-370f803f498d?auto=format&fit=crop&w=700&q=85"],
      ["Clean Code","Robert C. Martin","Teknologi",2008,3,"https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=700&q=85"],
      ["Negeri 5 Menara","Ahmad Fuadi","Fiksi",2009,4,"https://images.unsplash.com/photo-1516979187457-637abba4f935?auto=format&fit=crop&w=700&q=85"],
      ["The Pragmatic Programmer","David Thomas","Teknologi",1999,2,"https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=700&q=85"]
    ];
    for(const b of seed) await run("INSERT INTO books(title,author,category,year,stock,cover) VALUES(?,?,?,?,?,?)",b);
  }
}
const activity = async text => run("INSERT INTO activities(activity) VALUES(?)",[text]);

app.get("/api/health",(req,res)=>res.json({status:"ok",message:"API perpustakaan aktif"}));

app.get("/api/books",async(req,res)=>{
  try{
    const {search="",category="Semua",sort="default"}=req.query;
    let sql="SELECT * FROM books WHERE 1=1", args=[];
    if(search.trim()){sql+=" AND (LOWER(title) LIKE ? OR LOWER(author) LIKE ? OR LOWER(category) LIKE ?)";const q="%"+search.toLowerCase()+"%";args.push(q,q,q);}
    if(category && category!=="Semua"){sql+=" AND category=?";args.push(category);}
    const sorts={"title-asc":"title COLLATE NOCASE ASC","title-desc":"title COLLATE NOCASE DESC","year-desc":"year DESC","stock-desc":"stock DESC"};
    sql+=" ORDER BY "+(sorts[sort]||"id ASC");
    res.json(await all(sql,args));
  }catch(e){res.status(500).json({error:e.message});}
});

app.post("/api/books",async(req,res)=>{
  try{
    const {title,author,category,year,stock,cover=""}=req.body;
    if(!title||!author||!category||!Number.isInteger(Number(year))||Number(stock)<0) return res.status(400).json({error:"Data buku belum lengkap atau tidak valid."});
    const r=await run("INSERT INTO books(title,author,category,year,stock,cover) VALUES(?,?,?,?,?,?)",[title,author,category,Number(year),Number(stock),cover]);
    await activity("Admin menambahkan buku: "+title);
    res.status(201).json(await get("SELECT * FROM books WHERE id=?",[r.id]));
  }catch(e){res.status(500).json({error:e.message});}
});

app.put("/api/books/:id",async(req,res)=>{
  try{
    const {title,author,category,year,stock,cover=""}=req.body;
    const r=await run("UPDATE books SET title=?,author=?,category=?,year=?,stock=?,cover=? WHERE id=?",[title,author,category,Number(year),Number(stock),cover,req.params.id]);
    if(!r.changes)return res.status(404).json({error:"Buku tidak ditemukan."});
    await activity("Admin memperbarui data buku: "+title);
    res.json(await get("SELECT * FROM books WHERE id=?",[req.params.id]));
  }catch(e){res.status(500).json({error:e.message});}
});

app.delete("/api/books/:id",async(req,res)=>{
  try{
    const id=req.params.id;
    const active=await get("SELECT COUNT(*) AS n FROM loans WHERE book_id=? AND returned_at IS NULL",[id]);
    if(active.n) return res.status(409).json({error:"Buku masih dipinjam dan tidak dapat dihapus."});
    const b=await get("SELECT title FROM books WHERE id=?",[id]);
    if(!b)return res.status(404).json({error:"Buku tidak ditemukan."});
    await run("DELETE FROM books WHERE id=?",[id]);
    await activity("Admin menghapus buku: "+b.title);
    res.json({message:"Buku dihapus."});
  }catch(e){res.status(500).json({error:e.message});}
});

app.get("/api/queue",async(req,res)=>{
  try{res.json(await all(`SELECT q.id,q.book_id,q.borrower,q.requested_at,b.title FROM borrow_queue q JOIN books b ON b.id=q.book_id WHERE q.status='waiting' ORDER BY q.id ASC`));}
  catch(e){res.status(500).json({error:e.message});}
});

app.post("/api/borrow",async(req,res)=>{
  try{
    const {bookId,borrower}=req.body;
    if(!bookId||!borrower||!borrower.trim())return res.status(400).json({error:"Nama peminjam wajib diisi."});
    const book=await get("SELECT * FROM books WHERE id=?",[bookId]);
    if(!book)return res.status(404).json({error:"Buku tidak ditemukan."});
    if(book.stock<1)return res.status(409).json({error:"Stok buku sedang habis."});
    const r=await run("INSERT INTO borrow_queue(book_id,borrower) VALUES(?,?)",[bookId,borrower.trim()]);
    await activity(borrower.trim()+" mengajukan peminjaman: "+book.title);
    res.status(201).json({message:"Permintaan masuk antrean.",id:r.id});
  }catch(e){res.status(500).json({error:e.message});}
});

app.post("/api/queue/process",async(req,res)=>{
  try{
    const first=await get("SELECT * FROM borrow_queue WHERE status='waiting' ORDER BY id ASC LIMIT 1");
    if(!first)return res.status(404).json({error:"Antrean kosong."});
    const book=await get("SELECT * FROM books WHERE id=?",[first.book_id]);
    if(!book||book.stock<1){await run("UPDATE borrow_queue SET status='unavailable' WHERE id=?",[first.id]);return res.status(409).json({error:"Stok habis; permintaan pertama ditandai tidak tersedia."});}
    await run("UPDATE books SET stock=stock-1 WHERE id=?",[book.id]);
    await run("INSERT INTO loans(book_id,borrower) VALUES(?,?)",[book.id,first.borrower]);
    await run("UPDATE borrow_queue SET status='processed' WHERE id=?",[first.id]);
    await activity("Peminjaman diproses (FIFO): "+book.title+" oleh "+first.borrower);
    res.json({message:"Peminjaman berhasil diproses.",book:book.title,borrower:first.borrower});
  }catch(e){res.status(500).json({error:e.message});}
});

app.get("/api/loans",async(req,res)=>{
  try{res.json(await all(`SELECT l.id,l.book_id,l.borrower,l.borrowed_at,b.title FROM loans l JOIN books b ON b.id=l.book_id WHERE l.returned_at IS NULL ORDER BY l.id DESC`));}
  catch(e){res.status(500).json({error:e.message});}
});
app.post("/api/loans/:id/return",async(req,res)=>{
  try{
    const loan=await get("SELECT l.*,b.title FROM loans l JOIN books b ON b.id=l.book_id WHERE l.id=? AND l.returned_at IS NULL",[req.params.id]);
    if(!loan)return res.status(404).json({error:"Transaksi aktif tidak ditemukan."});
    await run("UPDATE loans SET returned_at=CURRENT_TIMESTAMP WHERE id=?",[loan.id]);
    await run("UPDATE books SET stock=stock+1 WHERE id=?",[loan.book_id]);
    await activity("Pengembalian buku: "+loan.title+" oleh "+loan.borrower);
    res.json({message:"Buku berhasil dikembalikan."});
  }catch(e){res.status(500).json({error:e.message});}
});

app.get("/api/activities",async(req,res)=>{
  try{res.json(await all("SELECT * FROM activities ORDER BY id DESC LIMIT 20"));}
  catch(e){res.status(500).json({error:e.message});}
});
// POP menghapus aktivitas paling baru dari stack (LIFO).
app.delete("/api/activities/top",async(req,res)=>{
  try{
    const top=await get("SELECT * FROM activities ORDER BY id DESC LIMIT 1");
    if(!top)return res.status(404).json({error:"Stack kosong."});
    await run("DELETE FROM activities WHERE id=?",[top.id]);
    res.json({message:"Elemen teratas stack dihapus.",activity:top.activity});
  }catch(e){res.status(500).json({error:e.message});}
});
app.delete("/api/activities",async(req,res)=>{
  try{await run("DELETE FROM activities");res.json({message:"Riwayat dibersihkan."});}
  catch(e){res.status(500).json({error:e.message});}
});

app.get("/api/stats",async(req,res)=>{
  try{
    const books=await get("SELECT COUNT(*) AS total,COALESCE(SUM(stock),0) AS available FROM books");
    const loans=await get("SELECT COUNT(*) AS total FROM loans WHERE returned_at IS NULL");
    const queue=await get("SELECT COUNT(*) AS total FROM borrow_queue WHERE status='waiting'");
    res.json({totalBooks:books.total,available:books.available,borrowed:loans.total,queue:queue.total});
  }catch(e){res.status(500).json({error:e.message});}
});

init().then(()=>app.listen(PORT,()=>console.log(`RuangBaca berjalan di http://localhost:${PORT}`)))
.catch(e=>{console.error("Gagal menyiapkan database:",e);process.exit(1);});
