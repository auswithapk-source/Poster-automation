require("dotenv").config();

const express = require("express");
const cors = require("cors");
const puppeteer = require("puppeteer");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send(`
  <html>
  <head>
    <title>Poster Generator</title>

    <style>
      body{
        font-family:Arial;
        background:#f4f4f4;
        display:flex;
        justify-content:center;
        align-items:center;
        height:100vh;
      }

      .box{
        background:white;
        padding:20px;
        border-radius:10px;
        width:400px;
        box-shadow:0 0 10px rgba(0,0,0,.2);
      }

      input,select,button{
        width:100%;
        padding:12px;
        margin-top:10px;
      }

      img{
        width:100%;
        margin-top:20px;
      }
    </style>
  </head>

  <body>

    <div class="box">

      <h2>AI Poster Generator</h2>

      <input id="prompt"
      placeholder="Enter poster idea">

      <select id="theme">
        <option>Luxury</option>
        <option>Diwali</option>
        <option>Pongal</option>
      </select>

      <button onclick="generatePoster()">
        Generate Poster
      </button>

      <img id="poster"/>

    </div>

<script>

async function generatePoster(){

const prompt =
document.getElementById(
"prompt"
).value;

const theme =
document.getElementById(
"theme"
).value;

const res =
await fetch("/generate",{
method:"POST",
headers:{
"Content-Type":
"application/json"
},
body:JSON.stringify({
prompt,
theme
})
});

const data =
await res.json();

document.getElementById(
"poster"
).src =
data.image + "?" +
Date.now();

}

</script>

  </body>
  </html>
  `);
});

app.post("/generate", async(req,res)=>{

const html = `
<html>
<body style="
width:1080px;
height:1080px;
display:flex;
justify-content:center;
align-items:center;
background:black;
color:white;
font-family:Arial;
text-align:center;
">

<div>

<h1 style="
font-size:70px;
">
Luxury Villa Launch
</h1>

<p style="
font-size:35px;
">
Premium Villas Starting ₹75 Lakhs
</p>

<button style="
padding:20px;
font-size:30px;
background:gold;
border:none;
border-radius:10px;
">
Book Now
</button>

</div>

</body>
</html>
`;

const browser =
await puppeteer.launch({
headless:true
});

const page =
await browser.newPage();

await page.setViewport({
width:1080,
height:1080
});

await page.setContent(html);

await page.screenshot({
path:"poster.png"
});

await browser.close();

res.json({
image:"/poster.png"
});

});

app.use(express.static(__dirname));

app.listen(5000,()=>{
console.log(
"Server Running:5000"
);
});