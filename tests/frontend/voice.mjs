import { expect } from "@playwright/test";
import { launch, widths, setup } from "./meal-browser.mjs";
const browser = await launch();
try {
  for (const width of widths) {
    const {
      page,
      input,
      button,
      dialog,
      activate,
      boot,
      reflow,
      writes,
      close,
    } = await setup(browser, width);
    await page.addInitScript(() => {
      window.SpeechRecognition = class {
        static async available() {
          return "available";
        }
        start() {
          window.rec = this;
        }
        stop() {}
        abort() {}
      };
    });
    await boot();
    await input.fill("Keep my draft");
    await activate("Voice draft");
    await expect(dialog).toContainText("remotely");
    await reflow();
    expect(await page.evaluate(() => !!window.rec)).toBe(false);
    await page.getByLabel("Speech language").selectOption("hi-IN");
    await activate("Start dictation");
    await expect(dialog).toContainText("Listening on this device");
    expect(
      await page.evaluate(() => [window.rec.lang, window.rec.processLocally]),
    ).toEqual(["hi-IN", true]);
    const result = () =>
      page.evaluate(() => {
        window.rec.onresult({
          results: [{ isFinal: true, 0: { transcript: "yes" } }],
        });
        window.rec.onend();
      });
    await activate("Cancel");
    await result();
    await expect(input).toHaveValue("Keep my draft");
    await activate("Voice draft");
    for (const [error, text] of [
      ["not-allowed", "denied"],
      ["no-speech", "No speech"],
    ]) {
      await activate("Start dictation");
      await expect(dialog).toContainText("Listening");
      await page.evaluate((error) => window.rec.onerror({ error }), error);
      await expect(dialog).toContainText(text);
    }
    await activate("Start dictation");
    await expect(dialog).toContainText("Listening");
    await activate("Stop");
    await expect(dialog).toContainText("Finishing dictation");
    await expect(button("Stop")).toBeDisabled();
    // A result after the end event must be ignored.
    await page.evaluate(() => window.rec.onend());
    await result();
    await expect(button("Use draft")).toHaveCount(0);
    await activate("Start dictation");
    await expect(dialog).toContainText("Listening");
    // A final transcript between stop and end is still part of this draft.
    await activate("Stop");
    await result();
    await expect(dialog).toContainText("Check the draft");
    await activate("Use draft");
    await expect(input).toHaveValue("yes");
    await expect(input).toBeFocused();
    await input.fill("edited without sending");
    await activate("Voice draft");
    await activate("Start dictation");
    await expect(dialog).toContainText("Listening");
    await page.keyboard.press("Escape");
    await result();
    await expect(input).toHaveValue("edited without sending");
    if (width === 390) {
      await activate("Voice draft");
      await activate("Start dictation");
      await expect(dialog).toContainText("Listening");
      await activate("Stop");
      await expect(dialog).toContainText("timed out", { timeout: 12000 });
      await result();
      await expect(button("Use draft")).toHaveCount(0);
      await activate("Cancel");
      await expect(input).toHaveValue("edited without sending");
    }
    await page.evaluate(() => {
      window.SpeechRecognition = undefined;
      window.webkitSpeechRecognition = undefined;
    });
    await activate("Voice draft");
    await expect(dialog).toContainText("unavailable");
    await activate("Back to typing");
    await expect(input).toHaveValue("edited without sending");
    expect(writes).toEqual(["/api/eval/token"]);
    await close();
    console.log(
      width,
      "voice mock, keyboard, privacy and typed fallback passed",
    );
  }
} finally {
  await browser.close();
}
