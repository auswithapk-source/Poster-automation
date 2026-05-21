const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { google } = require("googleapis");

const CONFIG = {
  profileDir: "./chatgpt-profile",
  outputFile: "poster.png",
  promptTimeoutMs: 420000,
  loginTimeoutMs: 300000,

  driveFolderId: "1xmmVJ_Xi14qmRyh5z0H69hQw2Zdb5_8D"
};
const PROMPT = `
Generate a premium refinancing poster for Karthik Mortgage.

STYLE:
- Modern cinematic finance ad
- White and orange colors
- Elegant typography
- Social media ready (1080x1080)

TEXT:
"Refinance Your Home Loan Today"
"Lower EMI • Better Rates"
"Fast Approval"

CONTACT:
sandeepsmr85@gmail.com

Generate only a premium quality poster image.
`;

function log(msg, error = false) {
  console.log(`${error ? "[ERROR]" : "[INFO] "} ${msg}`);
}

async function uploadToDrive(filePath) {
  const auth = new google.auth.GoogleAuth({
    keyFile: "credentials.json",
    scopes: ["https://www.googleapis.com/auth/drive.file"],
  });

  const drive = google.drive({
    version: "v3",
    auth,
  });

  const res = await drive.files.create({
   requestBody: {
  name: path.basename(filePath),
  mimeType: "image/png",

  parents: [CONFIG.driveFolderId],
},
    media: {
      mimeType: "image/png",
      body: fs.createReadStream(filePath),
    },
    fields: "id, webViewLink",
  });

  return res.data;
}

async function waitForImage(page, timeout) {
  const start = Date.now();

  while (Date.now() - start < timeout) {

    const images = page.locator("img");

    const count = await images.count();

    for (let i = count - 1; i >= 0; i--) {
      const img = images.nth(i);

      try {
        const src = await img.getAttribute("src");

        if (
          src &&
          (
            src.includes("oaiusercontent") ||
            src.includes("blob:") ||
            src.includes("data:image")
          )
        ) {
          const visible = await img.isVisible();

          if (visible) {
            return img;
          }
        }
      } catch {}
    }

    console.log("Waiting for image...");
    await page.waitForTimeout(5000);
  }

  throw new Error("Image generation timeout");
}

async function saveImage(page, src, outputPath) {

  if (src.startsWith("blob:")) {
    const base64 = await page.evaluate(async (url) => {
      const response = await fetch(url);
      const blob = await response.blob();

      return await new Promise((resolve) => {
        const reader = new FileReader();

        reader.onloadend = () =>
          resolve(reader.result.split(",")[1]);

        reader.readAsDataURL(blob);
      });
    }, src);

    fs.writeFileSync(
      outputPath,
      Buffer.from(base64, "base64")
    );

    return;
  }

  if (src.startsWith("data:image")) {
    const base64 = src.split(",")[1];

    fs.writeFileSync(
      outputPath,
      Buffer.from(base64, "base64")
    );

    return;
  }

  const response = await page.request.get(src);

  fs.writeFileSync(
    outputPath,
    await response.body()
  );
}

(async () => {
  let context;

  try {

    log("Launching Chrome...");

   context =
  await chromium.launchPersistentContext(
    CONFIG.profileDir,
    {
      headless: false,

      channel: "chrome",

      viewport: {
        width: 1400,
        height: 1000,
      },

      args: [
        "--disable-blink-features=AutomationControlled",
        "--disable-dev-shm-usage",
        "--no-sandbox",
        "--disable-web-security",
        "--disable-features=IsolateOrigins",
      ],
    }
  );

    const page =
      context.pages()[0] ||
      await context.newPage();

    log("Opening ChatGPT...");

   await page.goto(
  "https://chatgpt.com",
  {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  }
);

await page.waitForLoadState("load");

await page.waitForTimeout(10000);

    log("Waiting for ChatGPT...");

    await page.waitForTimeout(8000);

    const textarea =
      page.locator(
        'textarea, div[contenteditable="true"]'
      ).first();

    await textarea.waitFor({
      timeout: CONFIG.loginTimeoutMs,
    });

    log("Submitting prompt...");

    await textarea.click();
    await textarea.fill(PROMPT.trim());

    await page.keyboard.press("Enter");

    log("Generating poster...");

    const image =
      await waitForImage(
        page,
        CONFIG.promptTimeoutMs
      );

    const src =
      await image.getAttribute("src");

    if (!src)
      throw new Error("Image not found");

    await saveImage(
      page,
      src,
      CONFIG.outputFile
    );

    log("Image saved locally");

    log("Uploading to Drive...");

    const upload =
      await uploadToDrive(
        CONFIG.outputFile
      );

    console.log(
      "\nSUCCESS!"
    );

    console.log(
      "Drive Link:",
      upload.webViewLink
    );

  } catch (err) {

    log(err.message, true);

  }
})();