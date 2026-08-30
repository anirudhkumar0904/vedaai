# teacher-mark.png

The complete upload-screen mark exported from Figma: both peach rings, the
character, and the four orange badges, on a transparent background.

Processing applied to the raw export: the magenta selection stroke was cropped
off all four edges, the grey backdrop was flood-filled to transparent from the
corners (with a tight tolerance, since the palest outer ring is close in value
to that backdrop and gets eaten otherwise), then trimmed and padded square so
the circle never distorts.

To replace it, export the frame again and repeat that processing, or export with
a transparent background directly. Any square image works — it renders with
object-contain.

If the file is missing, components/TeacherMark.tsx rebuilds the same composition
from primitives, so the page never shows a broken image.
