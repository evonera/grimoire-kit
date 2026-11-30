import { absolutizeAssets } from "../lib/assetUrls.ts";
import { compileQuiz, sampleQuestions } from "../lib/quiz.ts";
import { siblingAppUrl } from "../lib/urls.ts";
import type { Template } from "./types.ts";

/** Built by the quiz builder from three sample questions full of fill-in guidance. */
const quiz: Template = {
  id: "quiz",
  title: "Study quiz",
  genre: "Education",
  description: "Questions, lives and a pass mark. Open the quiz builder to make your own.",
  cover: "covers/dungeon.svg",
  scenes: 12,
  load: async () =>
    absolutizeAssets(
      compileQuiz({
        title: "[Your quiz title]",
        questions: sampleQuestions().slice(0, 2),
        lives: 3,
        passMark: 1,
        backdrops: { bg_resolver_crypt: "assets/img/bg_resolver_crypt.svg", bg_markup_catacombs: "assets/img/bg_markup_catacombs.svg", bg_script_sanctum: "assets/img/bg_script_sanctum.svg" },
      }),
      siblingAppUrl("exam-dungeon"),
    ),
};

export default quiz;
