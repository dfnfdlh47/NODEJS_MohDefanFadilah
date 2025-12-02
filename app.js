const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const { body, validationResult, check, Result } = require('express-validator');
const methodOverride = require('method-override');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const flash = require('connect-flash');

require('./utils/db');
const Data = require('./model/data');
const user = require('./model/user');

const app = express();
const port = 3000;

// setup method override
app.use(methodOverride('_method'));

// setup ejs
app.set('view engine', 'ejs');
app.use(expressLayouts);
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));

//konfigurasi flash
app.use(cookieParser('secret'));
app.use(
  session({
    // cookie: { maxAge: 6000 },
    secret: 'secret',
    resave: true,
    saveUninitialized: true,
  })
);
app.use(flash());

//ngecek apakah user sudah login atau bbelum
const isAuth = (req, res, next) => {
    if (!req.session.isLoggedIn) {
        req.flash('msg', 'Anda harus login untuk mengakses halaman ini!');
        return res.redirect('/login');
    }
    next();
};

//halaman login
app.get('/login', (req, res) => {
    res.render('login', {
        title: 'Halaman Login Admin',
        layout: 'layouts/main-layout',
        msg: req.flash('msg') 
    });
});

//input form login
app.post('/login', async (req, res) => {
const { username, password } = req.body;

// cari username
const userDitemukan = await user.findOne({ username }); 

// ngecek username dan password
if (!userDitemukan || userDitemukan.password !== password) {
 req.flash('msg', 'Username atau Password salah!');
 return res.redirect('/login');
}

// berhasil
req.session.isLoggedIn = true;
req.session.username = userDitemukan.username;

// langsung ke halaman home
req.flash('msg', `Selamat Datang, ${userDitemukan.username}!`);
res.redirect('/'); 
});

//halaman home
app.get('/', isAuth, (req, res) => {
    const username = req.session.username || 'Admin'; 

    res.render('index', {
        nama: username, 
        title: 'Halaman Home',
        layout: 'layouts/main-layout',
        msg: req.flash('msg'), 
    });
});

// halaman about
app.get('/about', isAuth, (req, res) => {
 res.render('about', {
  layout: 'layouts/main-layout',
  title: 'Halaman About', 
});
});

// halaman contact
app.get('/data', isAuth, async (req, res) => {
  const siswa = await Data.find();
  
 res.render('data',  {
  layout: 'layouts/main-layout',
  title: 'Halaman Data Siswa', 
  siswa,
  msg: req.flash('msg'),
});
});

// halaman form tambah data contact
app.get('/data/add', isAuth, (req, res) => {
  res.render('add-data', {
    title: 'Form Tambah Data Siswa',
    layout: 'layouts/main-layout',
  });
});

// proses tambah data contact
app.post('/data', [
  body('nisn').custom(async (value) => {
    const duplikat = await Data.findOne({ nisn: value });
    if(duplikat) {
      throw new Error('NISN sudah ada!')
    }
    return true;
  }),

  body('nik').custom(async (value) => {
    const duplikat = await Data.findOne({ nik: value });
    if(duplikat) {
      throw new Error('NIK sudah ada!')
    }
    return true;
  }),

  check('tgl_masuk', 'Tanggal Masuk tidak boleh melebihi hari ini.').custom((value) => {
      const today = new Date().toISOString().split('T')[0]; 
      if (new Date(value) > new Date(today)) {
          throw new Error('Tanggal Masuk tidak boleh melebihi hari ini!');
      }
      return true;
  }),
  
  check('nisn', 'NISN harus 10 digit!').isLength({ min: 10, max: 10 }).isNumeric(),
  check('nik', 'NIK harus 16 digit!').isLength({ min: 16, max: 16 }).isNumeric(),

], async (req, res) => {
  const errors = validationResult(req);
  if(!errors.isEmpty()) {
    return res.render('add-data', {
      title: 'Form Tambah Data Siswa',
      layout: 'layouts/main-layout',
      errors: errors.array(),
    });
  } 
   try {
    await Data.create(req.body);   
    req.flash('msg', 'Data siswa berhasil ditambahkan!');
    res.redirect('/data');
  } catch (err) {
    console.error(err);
    res.send("Terjadi kesalahan saat menyimpan data.");
  }

});
app.delete('/data', (req, res) => {
  Data.deleteOne({ nisn: req.body.nisn }).then((Result) => {
      req.flash('msg', 'Data siswa berhasil dihapus!');
      res.redirect('/data');
    });
});

// halaman form ubah data contact
app.get('/data/edit/:nisn', async(req, res) => {
  const data = await Data.findOne({ nisn: req.params.nisn });

  res.render('edit-data', {
    title: 'Form Ubah Data Siswa',
    layout: 'layouts/main-layout',
    data,
    nisnWarning: 'NISN tidak dapat diubah, hanya data lain yang bisa diperbarui.',
  });
});

// proses ubah data
app.put('/data', [
  body('nama').custom(async (value, { req }) => {
    const duplikat = await Data.findOne({ nama : value});
    if(value !== req.body.oldNama && duplikat) {
      throw new Error('Nama siswa sudah ada!')
    }
    return true;
  }),


  check('tgl_masuk', 'Tanggal Masuk tidak boleh melebihi hari ini.').custom((value) => {
      const today = new Date().toISOString().split('T')[0]; 
      if (new Date(value) > new Date(today)) {
          throw new Error('Tanggal Masuk tidak boleh melebihi hari ini!');
      }
      return true;
  }),

  check('nisn', 'NISN tidak valid!').isLength({ min: 10, max: 10 }).isNumeric(),
  check('nik', 'NIK tidak valid!').isLength({ min: 16, max: 16 }).isNumeric(),
  check('nokk', 'No. KK tidak valid!').isNumeric(),
  ], (req, res) => {
  const errors = validationResult(req);
  if(!errors.isEmpty()) {
    res.render('edit-data', {
      title: 'Form Ubah Data Siswa',
      layout: 'layouts/main-layout',
      errors: errors.array(),
      data: req.body,
       nisnWarning: 'NISN tidak dapat diubah, hanya data lain yang bisa diperbarui.',
    });
  } else {
    Data.updateOne({ _id: req.body._id },
      {
        $set: {
          nama: req.body.nama,
          jk: req.body.jk,
          nik: req.body.nik,
          nokk: req.body.nokk,
          tingkat: req.body.tingkat,
          rombel: req.body.rombel,
          tgl_masuk: req.body.tgl_masuk,
          terdaftar: req.body.terdaftar,
          ttl: req.body.ttl,
        }
      }
    ).then((Result) => {
      req.flash('msg', 'Data siswa berhasil diubah!');
      res.redirect('/data');
    });
  }
});

// halaman detail contact
app.get('/data/:nama', async (req, res) => {
  const data = await Data.findOne({ nama: req.params.nama });
  
 res.render('detail',  {
  layout: 'layouts/main-layout',
  title: 'Halaman Detail Siswa', 
  data,
});
});

// halaman logout
app.get('/logout', isAuth, (req, res) => {
    req.flash('msg', 'Anda telah berhasil logout!');
    req.session.destroy(err => {
        if (err) return res.redirect('/');
        res.redirect('/login');
    });
});


app.listen(port, () => {
    console.log(`Mongo Data App | listening a ${port}`);
});