import { absolutizeAssets } from "../lib/assetUrls.ts";
import { compileQuiz, sampleQuestions } from "../lib/quiz.ts";
import { ownAppUrl } from "../lib/urls.ts";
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
        backdrops: { bg_study_hall: "quiz/bg_study_hall.svg" },
      }),
      ownAppUrl(),
    ),
};

export default quiz;
