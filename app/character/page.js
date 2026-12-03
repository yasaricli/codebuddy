"use client";

import { Suspense } from "react";

// Partials
import SpeechBubble from "./partials/SpeechBubble";
import ContextMenu from "./partials/ContextMenu";
import BuddyBody from "./partials/BuddyBody";

// Hooks
import useBuddy from "@/hooks/useBuddy";
import useCharacterSync from "@/hooks/useCharacterSync";

// Utils
import { accent } from "@/utils/palette";
import { send, pathForFile } from "@/utils/bridge";
import { escapePath } from "@/utils/shortcuts";

// Styles
import Styles from "./styles.module.scss";

const CharacterView = () => {
  const { name, color, size } = useBuddy();
  const px = Number(size) || 5;
  useCharacterSync();

  // files dropped on the buddy go to its Claude session; the main process lets the window take the drag
  const dragOver = (e) => e.preventDefault();
  const drop = (e) => {
    e.preventDefault();
    const paths = [...e.dataTransfer.files].map(pathForFile).filter(Boolean);
    if (paths.length) send("drop-files", paths.map(escapePath).join(" "));
  };

  return (
    <main className={Styles.stage} onDragOver={dragOver} onDrop={drop} style={{ "--buddy": accent(color), "--grow": `${(px - 5) * 9}px` }}>
      <SpeechBubble />
      <ContextMenu />
      <BuddyBody name={name} color={color} px={px} />
    </main>
  );
};

const CharacterPage = () => (
  <Suspense>
    <CharacterView />
  </Suspense>
);

export default CharacterPage;
