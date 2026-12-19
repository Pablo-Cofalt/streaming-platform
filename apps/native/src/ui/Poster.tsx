import type { TitleCard } from "@streaming/api-client";
import { memo } from "react";
import { Artwork } from "./Artwork";
import { Focusable } from "./Focusable";

/** A 2:3 poster that opens the title. Memoized: rows re-render without redrawing it. */
export const Poster = memo(function Poster({
  title,
  width,
  height,
  onOpen,
  onFocusTitle,
  preferredFocus,
}: {
  title: TitleCard;
  width: number;
  height: number;
  onOpen: (title: TitleCard) => void;
  /** TV: focus rests on this poster (used to prefetch its detail). */
  onFocusTitle?: (title: TitleCard) => void;
  preferredFocus?: boolean;
}) {
  return (
    <Focusable
      onPress={() => onOpen(title)}
      onFocus={onFocusTitle && (() => onFocusTitle(title))}
      grow
      preferredFocus={preferredFocus}
      accessibilityLabel={title.name}
    >
      <Artwork id={title.id} name={title.name} url={title.posterUrl} style={{ width, height }} />
    </Focusable>
  );
});
