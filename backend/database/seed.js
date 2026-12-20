require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const DONORS = [
  ["Urram Shahzad","03334059959","A+",null],["Salman Ahmad","03334132749","A+",null],["Khuram Arif","03454222415","A+",null],
  ["Mirza Shehzad","03334235142","A+","04237074103"],["Mian Rizwan Ul Haq","03214689585","A+","042111500111"],
  ["Kunwar Naveed","03224428692","A+",null],["Zohaib","03334550884","A+",null],["M Harris Omer","03224287688","A+","04237509629"],
  ["Zaheer","03074538028","A+",null],["Haroon Azam","03454186727","A+","04235887033"],["Ayaz Abdullah","03344349509","A+",null],
  ["Jawad Masood Chohan","03224035601","A+",null],["Usman","0322435528","A+",null],["Bilal Ramzan","03018494600","A+",null],
  ["Iftikhar","03455544617","A+",null],["Muhammad Hafeez","03334061188","A+","04236360154"],["Abbas Haider Zaidi","03214281680","A+",null],
  ["Mohammed Ejaz","03214051985","A+",null],["Sabir Hussain","03214242541","A+",null],["Mohammad Adnan","03238650589","A+","03024281132"],
  ["Basharat Ali","03434388598","A+",null],["Mohammad Kashif","03324363544","A+","03455347089"],["Zahid Javed","03454634583","A+",null],
  ["Waqar Hassan","03336389006","A+",null],["Mohammad Shafiq","03136507032","A+",null],["Saqib Sarwar","03334482509","A+",null],
  ["M Adnan Seyal","03005027124","A+",null],
  ["Imran Malik","03454599995","A-","03214599995"],["Muhammad Umar","03137281122","A-",null],["Usman","03454286264","A-",null],
  ["M Nawaz Awan","03334363051","A-","04237003993"],
  ["Hafiz Asim","03314181744","B+",null],["Tahir Naveed","03008002622","B+",null],["Mohammad Imran","03218880679","B+",null],
  ["Mohammad Anas Rafiq","03324861690","B+",null],["Mohammad Rafiq","03469720524","B+",null],["Usama Usman","03336871501","B+",null],
  ["Waqas Sarwer","03136957261","B+",null],["Mumtaz Ahmad Malik","03009465496","B+",null],["Kamran Jahangir Malik","03004557893","B+","03077445156"],
  ["Qamar Shahzad","03004994065","B+",null],["Ehtesham Ulhaq","03335765774","B+",null],["Ghulam Mohyuddin","03224054204","B+",null],
  ["M Amir Hanif","03338924189","B+",null],["Ahmad","03004188817","B+","03349733144"],["Babar Khursheed","03334829932","B+",null],
  ["Tauseef Masood","03218755196","B+","03334972030"],["Hamid Khan","03004201169","B+","04236310527"],["Kashif Altaf","03214352062","B+",null],
  ["Adnan","03224436200","B+",null],["Muhammad Usman","03234683787","B+","0426307376"],["Tayyab Ashaq","03224887879","B+",null],
  ["Sajid","03238823987","B+",null],["Imran","03034634007","B+",null],["Sami ullah","03214465909","B+","04235176780"],
  ["Kazim Shah","03469556174","B+",null],["Fazal-Ur-Rehman","03009404250","B+","04235711793"],["Azeem Aziz","03444554912","B+",null],
  ["Ibrahim","03218827579","B+",null],["Asad Mustafa","03334663303","B+",null],["Faizan ul Hassan","03008165997","B+",null],
  ["Fiaz Ahmad Kashif","03334914118","B+",null],["Shuaib M Shahzad","03216408889","B+",null],["Abdul Jabbar","03067614886","B+",null],
  ["Mohammad Farhan","03214119941","B+",null],["Mohammad Nadeem Akhtar","03477454899","B+",null],["Malik Ehsan Ellahi","03025326925","B+",null],
  ["Innayat Ullah Khn Nizi","03349742947","B+",null],["Fawad Rashid","03134828120","B+",null],["Imran Haider","03214247205","B+",null],
  ["Mohammad Kahif","03004075481","B+",null],["Umer Farooq","03337846446","B+",null],["Munir Ahamd","03467812330","B+",null],
  ["Hassan Bin Ghafoor","03219344441","B+",null],["Khuram Shahzad","03214706997","B+",null],["Nadeem Akram","03004446101","B+",null],
  ["Air Raza","03004624606","B+",null],
  ["Mamud Rasheed","03224865184","B-",null],["Asad","03004916522","B-",null],["Abdur Rehman Khan","03334910494","B-",null],
  ["Munir Ahmad","03476944839","B-",null],["Majid Mustafa","03324550225","B-",null],
  ["Ahmad Ali","03224207168","AB+",null],["Shamshad Ali","03219423212","AB+",null],["Ramiz","03234383402","AB+",null],
  ["Ahmad","03217244778","AB+",null],["Shrafat","03444678227","AB+",null],["Sajid Ali","03054110421","AB+","5801859"],
  ["Hassan","03334588090","AB+",null],["Zohaib Asif","03129990888","AB+","03334505377"],["Asim Hafeez","03214334850","AB+","4235006015"],
  ["Muhammad Baqar","03445507028","AB+","0425025486"],["M Mutahir Saddam","03444577748","AB+",null],["Adeel Ghaffar","03457334979","AB+",null],
  ["Rizwan Shahzad","03006547407","AB+",null],["Mudassar Sarfraz","03336004023","AB+",null],["Mobashar Hussain","03244142433","AB+",null],
  ["Usama Tabish","03317464963","AB+",null],
  ["Ramiz","03234383433","AB-",null],["M. Usman Farrukh","03004494434","AB-",null],
  ["Osama","03314525345","O+",null],["Mr. Dastgir","03224636590","O+",null],["Ghulam Murtaza Ansari","03349838138","O+",null],
  ["Atif Aziz","03014761634","O+",null],["Qaiser Abbas","03026126275","O+",null],["Ghulam Abbas","03006660982","O+",null],
  ["Basharat Ali","03347790860","O+",null],["Haris Ameer","03327213353","O+",null],["Mirza Hasham Zia Baig","03324540485","O+","04237442249"],
  ["Mohammad Najib Subhani","03004388508","O+",null],["Nadir Hasan","03068703558","O+",null],["Sh. Awais","03334205916","O+",null],
  ["Arslan Bashir","03006379700","O+",null],["M. Zain Usman","03226840398","O+","03045001050"],["Hassan","03324134114","O+",null],
  ["Muhammad Bazan","03004462689","O+",null],["Abdul Mannan","03224873787","O+","04237844689"],["Ahmed","03214456070","O+",null],
  ["Hafiz M Umar Nisar","03004780439","O+",null],["M Usman Hameed","03334455211","O+",null],["Farhan","03124323819","O+","03334323819"],
  ["Kamran John","03434000146","O+",null],["Taoqir-ul-Hassan","03328312313","O+",null],["Imran Sajid","03334539892","O+","04237533330"],
  ["Muhammad Bilal","03215600411","O+",null],["Jahrukh Tariq","03217302747","O+",null],["Muhammad Kokab Iqbal","03004188850","O+","03134188850"],
  ["Qaisar Irfan","03214471988","O+",null],["Wasif Butt","033345183018","O+",null],["Syed Farooq Haider","03246902280","O+","04238550501"],
  ["Ch. M. Asif","03434532617","O+",null],["Zahid Ali","03225033320","O+",null],["Munawar Iqbal","03326045072","O+",null],
  ["Wasim Naeem","03364133582","O+","03234770832"],["M Umer Raza","03346393933","O+",null],["Umer Farooq","03334219591","O+",null],
  ["Farooq Ahmad","03004348339","O+",null],["Farhad Rasheed","03467421590","O+",null],["Mohammad Saleem","03212367977","O+",null],
  ["Bilal Shahid","03227972978","O+",null],["Hafiz Irfan Ahamd","03474221699","O+",null],["Mohammad Farooq","03216332681","O+",null],
  ["Imran Siddique","03316785335","O+",null],["Mohammad Zafar Iqbal","03214047487","O+",null],["Iftikhar Yaseen","03214666442","O+",null],
  ["Bilal Arshad","03334498872","O+",null],["Atif Shafiq","03334715553","O+",null],["Gohar Fareed Khan","03454660882","O+",null],
  ["Dr. Abdul Rehman","03364262588","O+",null],
  ["Umar Mushtaq","03049890849","O-",null],["S Asim Zubair","03228042946","O-",null],["Mohammad Farooq","03009485173","O-",null],
  ["Ch. Naeem","03014160771","O-",null],["Rana Imran","03219456806","O-",null],
];

const pad = (n, l = 4) => String(n).padStart(l, '0');

async function seed() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT, user: process.env.DB_USER,
    password: process.env.DB_PASS, database: process.env.DB_NAME,
  });
  console.log('Connected to MySQL');

  const donorHash = await bcrypt.hash(process.env.DEFAULT_DONOR_PASSWORD, 10);
  const adminHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
  const recipHash = await bcrypt.hash('Recipient@123', 10);

  await conn.execute(
    `INSERT INTO users (user_code, role, name, email, phone, password_hash, blood_group, city, is_verified, is_active, is_available)
     VALUES ('A0001','admin',?,?,?,?, 'O+','Lahore',1,1,0)
     ON DUPLICATE KEY UPDATE name=VALUES(name), email=VALUES(email), password_hash=VALUES(password_hash)`,
    [process.env.ADMIN_NAME, process.env.ADMIN_EMAIL, process.env.ADMIN_PHONE, adminHash]
  );
  console.log('Admin: ' + process.env.ADMIN_EMAIL + ' / ' + process.env.ADMIN_PASSWORD);

  let inserted = 0;
  for (let i = 0; i < DONORS.length; i++) {
    const [name, phone, group, phone2] = DONORS[i];
    const code = 'D' + pad(i + 1);
    try {
      await conn.execute(
        `INSERT INTO users (user_code, role, name, phone, phone2, blood_group, city, password_hash, is_verified, is_active, is_available)
         VALUES (?, 'donor', ?, ?, ?, ?, 'Lahore', ?, 1, 1, 1)
         ON DUPLICATE KEY UPDATE name=VALUES(name), blood_group=VALUES(blood_group)`,
        [code, name, phone, phone2, group, donorHash]
      );
      inserted++;
    } catch (e) { console.error('Skipped ' + name + ': ' + e.message); }
  }
  console.log('Donors seeded: ' + inserted);

  await conn.execute(
    `INSERT INTO users (user_code, role, name, email, phone, password_hash, blood_group, city, area,
      hospital, hospital_address, required_units, required_date, urgency, notes, is_verified, is_active, is_available)
     VALUES ('R0001','recipient','Fatima Malik','fatima@bloodlink.pk','03219876543',?, 'A+','Lahore','Gulberg',
      'Shaukat Khanum Memorial Hospital','Johar Town, Lahore',2, DATE_ADD(CURDATE(), INTERVAL 2 DAY), 'critical',
      'Patient admitted in ward B, needs 2 units urgently.', 1, 1, 0)
     ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash)`,
    [recipHash]
  );
  console.log('Recipient: fatima@bloodlink.pk / Recipient@123');

  const [[c]] = await conn.query('SELECT COUNT(*) c FROM users');
  console.log('Total users: ' + c.c);
  await conn.end();
}
seed().catch(e => { console.error('Seed failed:', e); process.exit(1); });