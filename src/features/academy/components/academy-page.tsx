"use client";

import { parseAsInteger, useQueryState } from "nuqs";

import { AcademyHomeView } from "./academy-home";
import { LessonView } from "./lesson-view";

/**
 * «Qo'llanma» bo'limi (183/184, javob 194). Ochiq dars manzilda
 * (`?dars=12`) — havola ulashiladi, bildirishnoma to'g'ri darsni ochadi.
 */
export function AcademyPage() {
  const [lessonId, setLessonId] = useQueryState("dars", parseAsInteger);

  if (lessonId !== null && lessonId > 0) {
    return (
      <LessonView
        key={lessonId}
        id={lessonId}
        onBack={() => void setLessonId(null)}
        onOpen={(id) => void setLessonId(id)}
      />
    );
  }
  return <AcademyHomeView onOpen={(id) => void setLessonId(id)} />;
}
