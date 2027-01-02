/** Słownik angielski. Jeden wiersz: polski | angielski. {0}, {1} to wstawiane wartości. */
export const EN_TEXT = `
Bez nazwy | Untitled
O aplikacji na CappySoft.pl | About this app on CappySoft.pl
CappyPixel – edytor pixel artu i animacji 2D | CappyPixel – pixel art and 2D animation editor
Kamera | Camera
Warstwa | Layer
Przekształcenie | Transform
Warstwa „{0}” jest zablokowana. | Layer “{0}” is locked.
Warstwa „{0}” jest ukryta. | Layer “{0}” is hidden.
Poza | Pose
Projekt CappyPixel | CappyPixel project
Zapisano {0} | Saved {0}
Rysuj po współrzędnych | Draw by coordinates
Rysuj po współrzędnych… | Draw by coordinates…
Rysowanie po współrzędnych | Drawing by coordinates
Kształt | Shape
Linia przez punkty | Line through points
Pojedyncze piksele | Single pixels
Prostokąt wypełniony | Filled rectangle
Elipsa wypełniona | Filled ellipse
Wypełnij obszar | Fill an area
Gumka przez punkty | Eraser through points
Punkty | Points
Nie rozumiem punktów. Przykład: 2,3 10,3 | I cannot read these points. Example: 2,3 10,3
Ta figura potrzebuje dwóch punktów: dwóch przeciwnych rogów. | This shape needs two points: two opposite corners.
Narysowano. | Drawn.
Te punkty leżą poza płótnem. | These points are outside the canvas.
Płótno ma {0} na {1} pikseli, liczymy od 0. Wpisz punkty: w poziomie, przecinek, w pionie, na przykład 2,3 10,3 10,8. Średnik zaczyna nową figurę. Kolor i grubość są takie jak przy ołówku. | The canvas is {0} by {1} pixels, counted from 0. Type points as across, comma, down, for example 2,3 10,3 10,8. A semicolon starts a new shape. Color and size are the same as for the pencil.
Projekt pobrano jako plik. | The project was downloaded as a file.
Otwarto {0} | Opened {0}
Nieobsługiwany typ pliku. | Unsupported file type.
Porzucić niezapisane zmiany? | Discard unsaved changes?
Projekt „{0}” ma zmiany, których nie ma w pliku. | Project “{0}” has changes that are not saved to a file.
Porzuć zmiany | Discard changes
Obraz ma {0}×{1} px, a limit to 1024×1024. | The image is {0}×{1} px. The limit is 1024×1024.
Import obrazu | Image import
Obraz jest większy od płótna, więc został przycięty. | The image is larger than the canvas, so it was cropped.
Import palety | Palette import
Wczytano kolory: {0} | Colors loaded: {0}
Nowy projekt | New project
Utwórz | Create
Nazwa | Name
Rozmiar płótna | Canvas size
Własny | Custom
Własna szerokość | Custom width
Własna wysokość | Custom height
Skaluj obraz | Scale image
Skaluj | Scale
Szerokość | Width
Wysokość | Height
Zachowaj proporcje (według szerokości) | Keep proportions (based on width)
Skalowanie obrazu | Image scaling
Skalowanie metodą najbliższego sąsiada, bez rozmycia. | Nearest-neighbor scaling, with no blur.
Zmień | Change
Położenie obrazu | Image position
Środek | Center
Dół, środek | Bottom center
Lewy górny róg | Top left corner
Kadrowanie | Crop
Płótno jest puste. | The canvas is empty.
Tu nie ma pikseli do przesunięcia. | There are no pixels to move here.
Nie ma czego skopiować. | There is nothing to copy.
Wytnij | Cut
Schowek jest pusty. | The clipboard is empty.
Warstwa {0} | Layer {0}
Nowa warstwa | New layer
Duplikat warstwy | Duplicate layer
Projekt musi mieć co najmniej jedną warstwę. | A project needs at least one layer.
Usunięcie warstwy | Delete layer
Kolejność warstw | Layer order
Pod tą warstwą nie ma innej. | There is no layer below this one.
Jedna z warstw jest zablokowana. | One of the layers is locked.
Scalenie warstw | Merge layers
Grupa {0} | Group {0}
Nowa grupa | New group
Duplikat klatki | Duplicate frame
Nowa klatka | New frame
Animacja musi mieć co najmniej jedną klatkę. | An animation needs at least one frame.
Usunięcie klatki | Delete frame
Przesunięcie klatki | Move frame
Sprite źródłowy | Source sprite
Sprite z edytora jest teraz źródłem postaci. Rysunek w edytorze pozostaje bez zmian. | The sprite from the editor is now the character source. The drawing itself is unchanged.
Płótno jest puste. Najpierw narysuj postać. | The canvas is empty. Draw a character first.
Zastąpić postać? | Replace the character?
Płótno ma inny rozmiar niż obecna postać, więc segmenty, szkielet i klipy zostaną usunięte. | The canvas size differs from the current character, so its segments, skeleton and clips will be removed.
Zastąp postać | Replace character
Najpierw pobierz sprite z edytora. | Get a sprite from the editor first.
Rozmiar płótna różni się od źródła postaci. Pobierz sprite ponownie. | The canvas size differs from the character source. Get the sprite again.
Segmenty z warstw | Segments from layers
Nowe segmenty: {0} | New segments: {0}
Najpierw dodaj szkielet, na przykład z szablonu. | Add a skeleton first, for example from a template.
Podział według kości | Split by bones
Zastąpić segmenty? | Replace the segments?
Automatyczny podział usunie obecne segmenty i utworzy nowe. Możesz to cofnąć. | Automatic splitting removes the current segments and creates new ones. You can undo this.
Zastąp segmenty | Replace segments
Szkielet: {0} | Skeleton: {0}
Dopasuj stawy, przeciągając ich punkty na rysunku. | Adjust the joints by dragging their points on the drawing.
Zastąpić szkielet? | Replace the skeleton?
Obecny szkielet i klipy zostaną usunięte. Możesz to cofnąć. | The current skeleton and clips will be removed. You can undo this.
Zastąp szkielet | Replace skeleton
Głębia | Depth
Klip {0} | Clip {0}
Ten ruch wymaga kości z szablonu (Humanoid, Chibi lub Czworonóg). | This motion needs bones from a template (Humanoid, Chibi or Quadruped).
Nowy klip | New clip
Najpierw dodaj klip. | Add a clip first.
Klucz pozy | Pose key
Usunięcie klucza | Delete key
Najpierw skopiuj pozę. | Copy a pose first.
Lustrzana poza | Mirrored pose
Wklejenie pozy | Paste pose
Poprawka klatki | Frame touch-up
Usunięcie poprawki | Delete touch-up
Zachowanie poprawki | Keep touch-up
Ołówek | Pencil
Rysuje piksele. Prawy przycisk używa drugiego koloru. | Draws pixels. The right button uses the second color.
Gumka | Eraser
Usuwa piksele do przezroczystości. | Erases pixels to transparency.
Linia | Line
Shift blokuje kąt co 45°. | Shift locks the angle to 45° steps.
Prostokąt | Rectangle
Shift rysuje kwadrat. | Shift draws a square.
Elipsa | Ellipse
Shift rysuje koło. | Shift draws a circle.
Wypełnij | Fill
Wypełnia obszar jednego koloru. | Fills an area of one color.
Pipeta | Picker
Pobiera kolor z obrazu. Z innym narzędziem przytrzymaj Alt. | Picks a color from the image. Hold Alt with any other tool.
Zaznacz | Select
Zaznacza prostokąt. Shift dodaje, Ctrl odejmuje. | Selects a rectangle. Shift adds, Ctrl subtracts.
Różdżka | Wand
Zaznacza obszar podobnego koloru. Shift dodaje, Ctrl odejmuje. | Selects an area of similar color. Shift adds, Ctrl subtracts.
Przekształć | Transform
Przesuwa, skaluje i obraca. Enter zatwierdza, Esc anuluje. | Moves, scales and rotates. Enter applies, Esc cancels.
Przesuń | Pan
Przesuwa widok. Z innym narzędziem przytrzymaj spację. | Pans the view. Hold Space with any other tool.
Odbicie w poziomie | Flip horizontally
Odbicie w pionie | Flip vertically
Plik | File
Nowy projekt… | New project…
Otwórz projekt… | Open project…
Nie udało się otworzyć pliku: {0} | Could not open the file: {0}
Nie udało się otworzyć pliku | Could not open the file
Projekt przykładowy: kapibary | Sample project: capybaras
Kapi ze szkieletem czeka w trybach Szkielet i Ruch 3D. | Kapi with a skeleton is waiting in the Skeleton and 3D motion modes.
Projekt przykładowy: poszukiwacz przygód | Sample project: adventurer
Zapisz | Save
Nie udało się zapisać: {0} | Could not save: {0}
Nie udało się zapisać | Could not save
Zapisz jako… | Save as…
Importuj obraz jako projekt… | Import image as project…
Nie udało się wczytać obrazu: {0} | Could not load the image: {0}
Nie udało się wczytać obrazu | Could not load the image
Importuj obraz jako warstwę… | Import image as layer…
Importuj obraz jako szkic… | Import image as sketch…
Zmień nazwę projektu… | Rename project…
Nazwa projektu | Project name
Eksport… | Export…
Edycja | Edit
Cofnij | Undo
Ponów | Redo
Ponów (drugi skrót) | Redo (second shortcut)
Kopiuj | Copy
Wklej | Paste
Wyczyść | Clear
Wyczyszczenie | Clear
Zaznacz wszystko | Select all
Usuń zaznaczenie | Deselect
Odwróć zaznaczenie | Invert selection
Odbij zaznaczenie w poziomie | Flip selection horizontally
Odbij zaznaczenie w pionie | Flip selection vertically
Obraz | Image
Skaluj obraz… | Scale image…
Rozmiar płótna… | Canvas size…
Kadruj do zaznaczenia | Crop to selection
Zakończ najpierw poprawianie klatki. | Finish touching up the frame first.
Najpierw zaznacz obszar. | Select an area first.
Przytnij do zawartości | Trim to content
Odbij obraz w poziomie | Flip image horizontally
Odbij obraz w pionie | Flip image vertically
Obróć płótno o 90° | Rotate canvas 90°
Obrót płótna | Rotate canvas
Dodaj kontur kolorem głównym | Add outline in the main color
Kontur | Outline
Zamień kolor główny na drugi | Replace main color with the second
Zamiana koloru | Replace color
Ogranicz warstwę do palety… | Limit layer to palette…
Ogranicz do palety | Limit to palette
Zastosuj | Apply
Dithering | Dithering
Ograniczenie palety | Limit to palette
Każdy piksel warstwy dostanie najbliższy kolor z palety „{0}”. | Every pixel on the layer gets the closest color from the “{0}” palette.
Widok | View
Dopasuj do okna | Fit to window
Siatka pikseli | Pixel grid
Pełny ekran | Full screen
Jasny lub ciemny motyw | Light or dark theme
Skróty klawiszowe… | Keyboard shortcuts…
Wyszukaj polecenie… | Find a command…
Język: polski lub angielski | Language: Polish or English
Tryb | Mode
Rysowanie | Drawing
Animacja | Animation
Szkielet | Skeleton
Ruch 3D | 3D motion
Eksport | Export
Odtwórz lub zatrzymaj | Play or stop
Poprzednia klatka | Previous frame
Następna klatka | Next frame
Duplikuj klatkę | Duplicate frame
Usuń klatkę | Delete frame
Dodaj klucz pozy | Add pose key
Kopiuj pozę | Copy pose
Skopiowano pozę. | Pose copied.
Wklej pozę | Paste pose
Wklej lustrzaną pozę | Paste mirrored pose
Zmień tempo klipu… | Change clip timing…
Zmień tempo klipu | Change clip timing
Przelicz | Recalculate
Nowa liczba klatek | New number of frames
Zmiana tempa | Change timing
Klucze zostaną proporcjonalnie rozsunięte lub ściśnięte. Poprawki klatek zostają pod swoimi numerami. | Keys are stretched or squeezed proportionally. Frame touch-ups stay at their frame numbers.
Dopracuj piksele klatki klipu | Touch up the pixels of a clip frame
Postać | Character
Pobierz sprite z edytora | Get sprite from the editor
Utwórz segmenty z warstw | Create segments from layers
Podziel sprite według kości | Split sprite by bones
Narzędzie | Tool
Zamień kolory miejscami | Swap colors
Mniejszy pędzel | Smaller brush
Większy pędzel | Larger brush
Przednia | Front
Tylna | Back
Miednica | Pelvis
Grzbiet | Spine
Głowa | Head
Skubanie trawy | Grazing
Radosny podskok | Happy hop
Kapibary nad stawem | Capybaras by the pond
Niebo i trawa | Sky and grass
Duża kapibara | Big capybara
Maluch | Little one
Staw | Pond
Kąpiel | Bath
Fale | Waves
Światło | Light
Kierunek | Direction
Siła | Strength
Światło otoczenia | Ambient light
Liczba odcieni | Number of shades
Cień | Shadow
Przesunięcie X | Offset X
Przesunięcie Y | Offset Y
Krycie | Opacity
Poświata | Glow
Zasięg | Range
Rozjaśniona krawędź | Edge highlight
Korekcja kolorów | Color correction
Odcień | Hue
Nasycenie | Saturation
Jasność | Brightness
Kontrast | Contrast
Ograniczona paleta | Limited palette
Poziomy na kanał | Levels per channel
Nie ma klatek do eksportu. | There are no frames to export.
Puste klatki: {0}. | Empty frames: {0}.
Grafika dotyka krawędzi i może być ucięta: {0}. | The artwork touches the edge and may be cut off: {0}.
Komórka jest mniejsza niż klatka, obraz zostanie przycięty. | The cell is smaller than the frame, so the image will be cropped.
Arkusz ma {0}×{1} px. Część silników gier obsługuje najwyżej 4096 px. | The sheet is {0}×{1} px. Some game engines support 4096 px at most.
W pliku nie ma kolorów. Obsługiwane formaty: .hex, .gpl i .pal (JASC). | The file has no colors. Supported formats: .hex, .gpl and .pal (JASC).
Plik jest uszkodzony albo nie jest projektem CappyPixel. | The file is damaged or is not a CappyPixel project.
To nie jest projekt CappyPixel. | This is not a CappyPixel project.
Projekt zapisano w nowszej wersji programu (format {0}). Zaktualizuj CappyPixel. | This project was saved in a newer version (format {0}). Update CappyPixel.
Nieobsługiwana wersja formatu: {0}. | Unsupported format version: {0}.
Projekt ma niepełne dane. | The project data is incomplete.
Rozmiar warstwy nie zgadza się z płótnem. | The layer size does not match the canvas.
Kość „{0}” jest w cyklu hierarchii. | Bone “{0}” is in a hierarchy loop.
Kość „{0}” ma nieistniejącego rodzica. | Bone “{0}” has a missing parent.
Kość „{0}” ma zerową długość. | Bone “{0}” has zero length.
Kość „{0}” ma odwrócony zakres kąta. | Bone “{0}” has a reversed angle range.
Kontroler „{0}” nie ma łańcucha dwóch kości. | Controller “{0}” has no two-bone chain.
Segment „{0}” jest pusty. | Segment “{0}” is empty.
Segment „{0}” nie jest przypisany do kości. | Segment “{0}” is not attached to a bone.
Możliwa szczelina przy stawie „{0}”: segmenty nie zachodzą na punkt obrotu. | Possible gap at joint “{0}”: the segments do not overlap the pivot point.
{0} (lustro) | {0} (mirror)
Biodra | Hips
Tułów | Torso
Ramię | Upper arm
Przedramię | Forearm
Dłoń | Hand
Udo | Thigh
Łydka | Calf
Stopa | Foot
Czworonóg | Quadruped
Ogon | Tail
Przednia góra | Front upper
Przednia dół | Front lower
Przednia łapa | Front paw
Tylna góra | Back upper
Tylna dół | Back lower
Tylna łapa | Back paw
IK noga | IK leg
IK ręka | IK arm
IK przednia | IK front
IK tylna | IK back
Bezczynność | Idle
Chód | Walk
Bieg | Run
Skok | Jump
Atak | Attack
Trafienie | Hit
Obrót 3D | 3D turn
Machanie | Wave
Przygoda | Adventure
Kształty | Shapes
Zaznaczanie | Selecting
Ustawienia narzędzia | Tool settings
Rozmiar | Size
Gładka linia | Smooth line
Usuwa schodkowe narożniki z linii o grubości 1 px | Removes jagged corners from 1 px lines
Wypełniony | Filled
Tolerancja | Tolerance
Tylko stykające się | Contiguous only
Rysuje co drugi piksel w szachownicę | Draws every other pixel in a checkerboard
Symetria pozioma (lewa i prawa) | Horizontal symmetry (left and right)
Symetria pionowa (góra i dół) | Vertical symmetry (top and bottom)
Kadruj | Crop
Kolor główny (lewy przycisk) | Main color (left button)
Drugi kolor (prawy przycisk) | Second color (right button)
Kod koloru | Color code
Dodaj kolor do palety | Add color to palette
Ten kolor już jest w palecie. | This color is already in the palette.
Nowy kolor palety | New palette color
Usuń bieżący kolor z palety | Remove current color from palette
Usunięcie koloru palety | Remove palette color
Wczytaj paletę (.hex, .gpl, .pal) | Load palette (.hex, .gpl, .pal)
Zapisz paletę (.gpl) | Save palette (.gpl)
Kolor {0} | Color {0}
{0}. Prawy przycisk ustawia drugi kolor. | {0}. The right button sets the second color.
Rysuj tylko kolorami z palety | Draw only with palette colors
Dotyczy rysowania oraz renderu postaci | Applies to drawing and to the character render
Blokada palety | Palette lock
Ukryj warstwę | Hide layer
Pokaż warstwę | Show layer
szkic | sketch
Odblokuj warstwę | Unlock layer
Zablokuj warstwę | Lock layer
Poprawiasz gotową klatkę klipu, która ma jedną warstwę. Warstwy projektu wrócą po zakończeniu poprawiania. | You are touching up a finished clip frame, which has a single layer. The project layers return when you finish.
Dodaj | Add
Duplikuj warstwę | Duplicate layer
Wyżej | Move up
Niżej | Move down
Scal z warstwą niżej | Merge with the layer below
Nowa grupa z bieżącą warstwą | New group with the current layer
Usuń warstwę | Delete layer
Grupa | Group
Rozwiń grupę | Expand group
Zwiń grupę | Collapse group
Ukryj grupę | Hide group
Pokaż grupę | Show group
Rozwiąż grupę | Ungroup
Rozwiązanie grupy | Ungroup
Krycie warstwy | Layer opacity
Bez grupy | No group
Szkic (nie trafia do eksportu) | Sketch (not exported)
Czas klatki | Frame duration
Zatrzymaj | Stop
Odtwórz | Play
Pętla | Loop
Przesuń klatkę w lewo | Move frame left
Wcześniej | Earlier
Przesuń klatkę w prawo | Move frame right
Później | Later
Klatka | Frame
Wszystkie | All
Zakres od | Range from
Zakres | Range
do | to
Cała animacja | Whole animation
Klatki | Frames
Klatka {0}, {1} ms | Frame {0}, {1} ms
{0}, klatka {1} | {0}, frame {1}
{0}, klatka {1}, pusta | {0}, frame {1}, empty
Wstecz | Before
W przód | After
Skala | Scale
Jednolite tło | Solid background
Kolor tła | Background color
Otwarcie projektu | Project opened
Zmiana efektu | Change effect
Nowy efekt | New effect
Kolejność efektów | Effect order
Postać 3D | 3D character
Cały obraz 2D | Whole 2D image
Usunięta warstwa | Deleted layer
Dodaj efekt | Add effect
Efekty nie zmieniają rysunku. Możesz je wyłączyć lub usunąć w każdej chwili. | Effects never change the drawing. You can turn them off or delete them at any time.
Efekty w projekcie | Effects in this project
Wyłącz efekt | Turn effect off
Włącz efekt | Turn effect on
Usuń efekt | Delete effect
Usunięcie efektu | Delete effect
Pokazuj efekty w edytorze 2D | Show effects in the 2D editor
Wyłącz, aby rysować na oryginalnych kolorach. Eksport zawsze zawiera włączone efekty. | Turn this off to draw on the original colors. Exports always include active effects.
Wcześniej w kolejności | Earlier in the order
Później w kolejności | Later in the order
Przywróć ustawienia efektu | Reset effect settings
Działa na | Applies to
Kolor | Color
Ręczne poprawki starsze niż zmiany szkieletu, kamery lub efektów: {0}. | Touch-ups older than changes to the skeleton, camera or effects: {0}.
Są półprzezroczyste piksele, na przykład z cienia lub poświaty. PNG je zachowa, ale w GIF będą pełne albo znikną. | There are semi-transparent pixels, for example from a shadow or glow. PNG keeps them, but in a GIF they become solid or disappear.
Ustawienia eksportu | Export settings
Eksport się nie udał: {0} | Export failed: {0}
Co eksportować | What to export
Klatki z edytora | Frames from the editor
Animacja 2D | 2D animation
Klipy postaci | Character clips
{0} ({1} kl.) | {0} ({1} fr.)
Układ arkusza | Sheet layout
Kolumny (0 = auto) | Columns (0 = auto)
Odstęp | Spacing
Margines | Margin
Komórka szer. (0 = auto) | Cell width (0 = auto)
Komórka wys. (0 = auto) | Cell height (0 = auto)
Kontrola przed eksportem | Pre-export check
Wszystko w porządku. | Everything looks good.
Arkusz PNG i metadane JSON (ZIP) | PNG sheet and JSON metadata (ZIP)
Zapisano arkusz i metadane. | Sheet and metadata saved.
Sam arkusz PNG | PNG sheet only
Zapisano arkusz. | Sheet saved.
Same metadane JSON | JSON metadata only
Zapisano metadane. | Metadata saved.
Sekwencja PNG (ZIP) | PNG sequence (ZIP)
Zapisano klatki: {0}. | Frames saved: {0}.
GIF, osobny dla każdego klipu | GIF, one per clip
Zapisano GIF. Kolory ograniczono do 255 na klatkę. | GIF saved. Colors were limited to 255 per frame.
Zapisano GIF. | GIF saved.
Bieżąca klatka PNG | Current frame as PNG
Zapisano klatkę. | Frame saved.
Granice klatek | Frame borders
kl., | fr.,
Wybierz co najmniej jeden klip. | Select at least one clip.
Wypełnienie | Fill
Płótno {0} na {1} pikseli, narzędzie {2} | Canvas {0} by {1} pixels, tool {2}
Poprawiasz klatkę | You are touching up frame
klipu | of clip
. Szkielet się nie zmienia. | . The skeleton does not change.
Zakończ poprawianie | Finish touch-up
Przeciągnij, skaluj uchwytami lub obróć kółkiem u góry. | Drag to move, scale with the handles, or rotate with the circle at the top.
Anuluj | Cancel
Zatwierdź | Apply
Pomniejsz | Zoom out
Powiększ | Zoom in
Kość | Bone
Wybierz | Select
Przeciągnij punkt stawu. Kliknij segment, aby go wybrać. | Drag a joint point. Click a segment to select it.
Nowa kość | New bone
Przeciągnij od stawu do końca kości. Rodzicem będzie wybrana kość. | Drag from the joint to the end of the bone. The selected bone becomes its parent.
Wytnij prostokąt | Cut rectangle
Zaznacz część postaci, aby zrobić z niej segment. Shift dodaje do wybranego. | Select a part of the character to make it a segment. Shift adds to the selected one.
Wytnij lassem | Cut with lasso
Obrysuj część postaci, aby zrobić z niej segment. Shift dodaje do wybranego. | Draw around a part of the character to make it a segment. Shift adds to the selected one.
Dodaj do maski | Add to mask
Maluj po sprite, aby dodać piksele do wybranego segmentu. | Paint over the sprite to add pixels to the selected segment.
Usuń z maski | Remove from mask
Usuwa piksele tylko z wybranego segmentu. | Removes pixels from the selected segment only.
Maluj głębię | Paint depth
Ustawia grubość pikseli wybranego segmentu. | Sets the pixel thickness of the selected segment.
Postać powstaje z rysunku. Pobierz sprite z edytora albo otwórz gotowy przykład i zobacz, jak jest zbudowany. | A character starts from a drawing. Get a sprite from the editor, or open a sample and see how it is built.
Powiększenie segmentu | Extend segment
Segment {0} | Segment {0}
Przesunięcie stawu | Move joint
Przeciągnij, aby wyznaczyć długość kości. | Drag to set the bone length.
W zaznaczeniu nie ma pikseli postaci. | The selection has no character pixels.
Kość {0} | Bone {0}
Nowy segment | New segment
Najpierw wybierz segment na liście. | Select a segment in the list first.
Maska segmentu | Segment mask
Pędzel | Brush
Grubość | Thickness
Koloruj segmenty | Color the segments
Przygotowanie postaci: segmenty i kości | Character setup: segments and bones
Tu pojawią się segmenty i kości postaci. | The character's segments and bones will appear here.
Usunięcie kości | Delete bone
Wybierz kość, która ma rodzica, na przykład łydkę lub przedramię. | Select a bone that has a parent, such as a calf or forearm.
Ta kość ma już kontroler IK. | This bone already has an IK controller.
Nowy kontroler IK | New IK controller
Wybierz kość, od której zaczyna się kończyna. | Select the bone where the limb starts.
Druga strona już istnieje. Usuń ją, aby utworzyć nową. | The other side already exists. Delete it to create a new one.
Lustro kości | Mirror bones
Utwórz lustrzaną kończynę | Create mirrored limb
Dodaj kontroler IK do wybranej kości | Add an IK controller to the selected bone
Szkielet z szablonu: {0} | Skeleton from template: {0}
Własny szkielet | Custom skeleton
Usuń kość {0} | Delete bone {0}
Kontroler | Controller
Usuń kontroler {0} | Delete controller {0}
Usunięcie kontrolera | Delete controller
Segmenty | Segments
Z warstw | From layers
Utwórz segmenty z warstw edytora | Create segments from the editor layers
Podziel sprite według najbliższych kości | Split the sprite by the nearest bones
Z kości | From bones
Zaokrąglij głębię wszystkich segmentów | Round the depth of all segments
Zaokrąglij | Round
Usuń głębię wszystkich segmentów | Remove the depth of all segments
Spłaszcz | Flatten
Ukryj segment | Hide segment
Pokaż segment | Show segment
Usuń segment {0} | Delete segment {0}
Usunięcie segmentu | Delete segment
Kontrola szkieletu | Skeleton check
Nie znaleziono błędów. | No problems found.
Obrót | Rotation
Pochylenie | Tilt
Skręt | Twist
Skala X | Scale X
Skala Y | Scale Y
Wybierz kość, kontroler lub segment, aby zobaczyć jego ustawienia. | Select a bone, controller or segment to see its settings.
Poza: {0} | Pose: {0}
Wyzeruj pozę kości | Reset bone pose
Budowa kości | Bone structure
Rodzic | Parent
Brak (kość główna) | None (root bone)
Staw X | Joint X
Staw Y | Joint Y
Długość | Length
Kąt od | Angle from
Kąt do | Angle to
IK: kończyna podąża za celem | IK: the limb follows the target
FK: obracasz każdą kość osobno | FK: you rotate each bone yourself
Udział IK | IK amount
Cel X | Target X
Cel Y | Target Y
Przypięty w miejscu | Pinned in place
Cel stoi nieruchomo, gdy porusza się reszta ciała | The target stays still while the rest of the body moves
Odwróć kierunek zgięcia | Reverse bend direction
Segment: {0} | Segment: {0}
Nieprzypisany | Not attached
Pozycja w głębi (Z) | Depth position (Z)
Większa wartość Z jest bliżej widza. | A larger Z is closer to the viewer.
Zaokrąglona bryła, do {0} px | Rounded volume, up to {0} px
Płaski segment | Flat segment
Bryła {0} | Volume {0}
Płaski | Flat
Przejście na IK | Switch to IK
Przejście na FK | Switch to FK
Cel IK | IK target
Tę kończynę prowadzi IK. Przeciągnij różowy cel albo przełącz ją na FK. | IK drives this limb. Drag the pink target or switch the limb to FK.
Przesunięcie | Move
Obrót kości | Rotate bone
Ustawiaj pozę | Edit the pose
Obracaj i przybliżaj kamerę eksportu | Orbit and zoom the export camera
Przywróć kamerę na wprost, w skali 1× | Reset the camera to front view at 1×
Na wprost | Front view
Kamera jest obrócona lub przybliżona. Aby postać wyglądała jak na rysunku, kliknij „Na wprost” w trybie Ruch 3D. | The camera is turned or zoomed. To make the character look like the drawing, click “Front view” in 3D motion mode.
Sam sprite, jak w eksporcie | Sprite only, as exported
Sprite z kośćmi | Sprite with bones
Swobodny podgląd: nie zmienia kamery eksportu | Free view: does not change the export camera
Swobodny podgląd | Free view
Użyj tego widoku w eksporcie | Use this view for export
Ustaw jako kamerę | Set as camera
Dopracuj piksele tej klatki | Touch up the pixels of this frame
Dopracuj klatkę | Touch up frame
Porzuć próbną pozę | Discard trial pose
Podgląd przestrzenny postaci | Spatial view of the character
Postać nie ma jeszcze segmentów. Przygotuj ją w trybie Szkielet. | The character has no segments yet. Set it up in Skeleton mode.
Przejdź do trybu Szkielet | Go to Skeleton mode
Szkielet, kamera lub efekty zmieniły się po ręcznej poprawce tej klatki. Poprawka nie została nadpisana. | The skeleton, camera or effects changed after this frame was touched up. The touch-up was not overwritten.
Zostaw poprawkę | Keep touch-up
Usuń poprawkę | Delete touch-up
Klatka poprawiona ręcznie | Touched-up frame
Kamera eksportu | Export camera
Wyzeruj kamerę | Reset camera
2.5D: ograniczony obrót | 2.5D: limited rotation
Pełny obrót 3D | Full 3D rotation
Pełne 3D | Full 3D
Perspektywa | Perspective
Klatka wynikowa | Output frame
Przesuń X | Shift X
Przesuń Y | Shift Y
Styl pikselowy | Pixel style
Obrót kości co | Bone rotation step
Płynnie | Smooth
Ciemniejsze boki brył | Darker sides
Dodatkowy kontur | Extra outline
Kolor konturu | Outline color
Klipy | Clips
Nowy pusty klip | New empty clip
Nowy | New
Nazwa klipu | Clip name
kl. | fr.
{0} wariant | {0} variant
Wariant klipu {0} | Variant of clip {0}
Wariant klipu | Clip variant
Usuń klip {0} | Delete clip {0}
Usunięcie klipu | Delete clip
Dodaj pusty klip albo zacznij od gotowego ruchu. | Add an empty clip or start from a ready-made motion.
Gotowe ruchy | Ready-made motions
Dodaj ruch: {0} | Add motion: {0}
Ruch staje się zwykłym klipem, więc każdy klucz możesz zmienić. | A motion becomes a regular clip, so you can change every key.
Łagodnie | Smooth
Liniowo | Linear
Przyspiesza | Speeds up
Zwalnia | Slows down
Z odbiciem | Overshoot
Skokowo | Stepped
Nie ma jeszcze klipu. Dodaj pusty albo wybierz gotowy ruch w panelu Klipy. | There is no clip yet. Add an empty one or pick a ready-made motion in the Clips panel.
Długość klipu | Clip length
Automatyczne klucze | Auto keys
Każda zmiana pozy od razu zapisuje klucz w bieżącej klatce | Every pose change saves a key at the current frame
Dodaj klucz | Add key
Usuń wybrany klucz | Delete selected key
Przejście | Easing
Wszystkie kości | All bones
Klatka klipu | Clip frame
Klatka {0}, poprawiona ręcznie | Frame {0}, touched up
Klatka {0} | Frame {0}
Dwuklik dodaje klucz | Double-click adds a key
Nowy klucz | New key
Klucz {0}, klatka {1} | Key {0}, frame {1}
Przesunięcie klucza | Move key
Przeciągnij romb, aby przesunąć klucz w czasie. Dwuklik w wierszu dodaje nowy. | Drag a diamond to move its key in time. Double-click a row to add one.
Nie udało się przywrócić autozapisu: {0} | Could not restore the autosave: {0}
Przeciągnij, aby przenieść panel | Drag to move the panel
Zamknij panel {0} | Close panel {0}
Zamknij panel | Close panel
Menu główne | Main menu
Układ | Layout
Panele | Panels
Zapisz ten układ… | Save this layout…
Zapisz układ paneli | Save panel layout
Zapisz układ | Save layout
Nazwa układu | Layout name
Mój układ {0} | My layout {0}
Usuń układ {0} | Delete layout {0}
Przywróć domyślny układ | Restore default layout
Wyszukaj polecenie | Find a command
Wpisz nazwę narzędzia lub polecenia | Type the name of a tool or command
Nie ma takiego polecenia. | No such command.
Szukaj polecenia | Find a command
Jasny motyw | Light theme
Ciemny motyw | Dark theme
Tryb pracy | Work mode
(niezapisany w pliku) | (not saved to a file)
Autozapis gotowy | Autosaved
Autozapis… | Autosaving…
Autozapis nie działa, zapisz projekt do pliku | Autosave is not working, save the project to a file
Ułóż panele po swojemu | Arrange the panels your way
Przeciągnij kartę panelu do krawędzi, aby go przypiąć, albo na inną kartę, aby je połączyć. Zamknięte panele otworzysz w menu Układ. | Drag a panel tab to an edge to dock it, or onto another tab to combine them. Reopen closed panels from the Layout menu.
Zobacz kapibary | See the capybaras
Zaczynam rysować | Start drawing
{0} (dwuklik lub F2 zmienia nazwę) | {0} (double-click or F2 to rename)
Narzędzia | Tools
Płótno | Canvas
Kolor i paleta | Color and palette
Warstwy | Layers
Podgląd 1× | Preview 1×
Historia | History
Efekty i światło | Effects and light
Oś czasu 2D | 2D timeline
Przygotowanie postaci | Character setup
Szkielet i segmenty | Skeleton and segments
Właściwości | Properties
Widok przestrzenny | Spatial view
Kamera i render | Camera and render
Oś czasu szkieletu | Skeleton timeline
Przywrócono domyślny układ tego trybu. | Restored the default layout of this mode.
Zapisano układ „{0}”. | Saved layout “{0}”.
Ten klawisz ma stałą funkcję. Wybierz inny. | This key has a fixed function. Choose another.
Skrót {0} jest zajęty przez przeglądarkę lub system. Wybierz inny. | The browser or system uses {0}. Choose another.
Skrót {0} odebrano poleceniu „{1}”. | {0} was taken from the “{1}” command.
Skróty klawiszowe | Keyboard shortcuts
Zamknij | Close
Kliknij skrót i naciśnij nową kombinację. Esc przerywa. | Click a shortcut and press a new combination. Esc cancels.
Szukaj skrótu | Find a shortcut
Zmień skrót: {0} | Change shortcut: {0}
Naciśnij klawisze… | Press keys…
Brak | None
Usuń skrót | Remove shortcut
Przywróć domyślny skrót | Restore default shortcut
Przywróć wszystkie domyślne | Restore all defaults
Gotowe | Done
Zmień język na polski | Zmień język na polski
{0} ({1}) | {0} ({1})
{0} ({1}). {2} | {0} ({1}). {2}
16 kolorów | 16 colors
8 kolorów | 8 colors
4 kolory | 4 colors
Jak na rysunku | Same as the drawing
Stara konsolka (zielony) | Old handheld (green)
Czarno-biały | Black and white
Filtry pixel-art | Pixel art filters
Przywróć filtry: jak na rysunku | Reset filters: same as the drawing
Styl | Style
Czysty obrót pikseli | Clean pixel rotation
Obraca części bez poszarpanych krawędzi | Rotates parts without jagged edges
Ukryj linie w stawach | Hide lines at joints
Kontur jednej części nie przecina drugiej tam, gdzie się łączą | The outline of one part does not cross the other where they meet
Tylko kolory z rysunku | Only colors from the drawing
Światło i cieniowanie używają najbliższych kolorów Twojego rysunku | Light and shading use the closest colors in your drawing
Usuń zabłąkane piksele | Remove stray pixels
Zamienia pojedyncze obce piksele na kolor otoczenia | Replaces single odd pixels with the surrounding color
Filtry i kamera | Filters and camera
Ekran startowy | Start screen
Projekt przykładowy: Kapi krok po kroku | Sample project: Kapi step by step
Kapi krok po kroku | Kapi step by step
Wstaw klip do animacji 2D | Insert clip into the 2D animation
Klip w animacji 2D | Clip in the 2D animation
Klip jest na nowej warstwie. Warstwy z rysunkiem postaci ukryłem, żeby się nie nakładały. | The clip is on a new layer. The layers with the character drawing are hidden so they do not overlap.
Klip jest na nowej warstwie. | The clip is on a new layer.
Zaktualizuj postać z rysunku | Update the character from the drawing
Zaktualizuj postać | Update character
Aktualizacja postaci | Character update
Postać ma już nowy wygląd. Szkielet i ruchy zostały bez zmian. | The character has its new look. The skeleton and motions are unchanged.
Rysunek zmienił się od czasu utworzenia postaci. | The drawing has changed since the character was created.
Nowa postać | New character
Obecny szkielet, części i klipy zostaną zastąpione. Możesz to cofnąć. | The current skeleton, parts and clips will be replaced. You can undo this.
Pomoc | Help
Instrukcja | User guide
Przewodnik | Guide
Przewodnik: ożyw postać | Guide: bring a character to life
Przewodnik: animacja klatka po klatce | Guide: frame-by-frame animation
Nie ma jeszcze postaci. Narysuj ją w trybie Rysowanie, a potem wybierz, kogo przedstawia. | There is no character yet. Draw one in Drawing mode, then choose what it shows.
Przejdź do rysowania | Go to drawing
Więcej narzędzi | More tools
Mniej narzędzi | Fewer tools
Ręczne wycinanie części, nowe kości i malowanie głębi | Manual part cutting, new bones and depth painting
Wycinaj części automatycznie | Cut parts automatically
Po przesunięciu stawu części wycinają się na nowo. Ręczna zmiana części wyłącza tę opcję. | After a joint moves, the parts are cut again. Changing a part by hand turns this off.
Ręczne części | Manual parts
Tu ożyje Twoja postać. Najpierw narysuj ją w trybie Rysowanie i wybierz szkielet. | Your character will come to life here. First draw it in Drawing mode and choose a skeleton.
Poprowadź mnie | Guide me
Narysuj | Draw
Narysuj całą postać na płótnie, najlepiej z boku i patrzącą w prawo. Zostaw odstęp między nogami. Możesz też wczytać gotowy obraz. | Draw the whole character on the canvas, ideally from the side and facing right. Leave a gap between the legs. You can also load an image.
Wczytaj obraz | Load image
Rysunek gotowy | Drawing ready
Wybierz szkielet | Choose a skeleton
Kogo narysowałeś? Program doda kości i sam podzieli rysunek na części. Twój rysunek zostanie bez zmian. | What did you draw? CappyPixel adds the bones and splits the drawing into parts. Your drawing stays unchanged.
Człowiek | Person
Człowiek z dużą głową | Person with a big head
Zwierzę na czterech łapach | Four-legged animal
Ustaw stawy | Place the joints
Przeciągnij białe punkty tak, aby leżały na stawach: kolanach, łokciach i szyi. Kolorowe części wytną się na nowo same. | Drag the white points onto the joints: knees, elbows and neck. The colored parts are cut again automatically.
Stawy na miejscu | Joints in place
Dodaj ruch | Add motion
Wybierz gotowy ruch. Możesz go potem zmienić, przeciągając kości postaci. | Choose a ready-made motion. You can change it later by dragging the character's bones.
Ruch gotowy | Motion ready
Użyj animacji | Use the animation
Wstaw ruch jako klatki na Oś czasu 2D, żeby dorysować tło, albo zapisz go do pliku. | Insert the motion as frames on the 2D timeline to draw a background, or save it to a file.
Wstaw do animacji 2D | Insert into 2D animation
Przejdź do eksportu | Go to export
Narysuj pierwszą klatkę | Draw the first frame
Narysuj obrazek na płótnie. To pierwsza klatka animacji. | Draw a picture on the canvas. It is the first frame of the animation.
Klatka gotowa | Frame ready
Dodaj kolejne | Add more
Powiel klatkę i zmień w niej coś małego, na przykład przesuń nogę. Powtarzaj. Poprzednia klatka prześwituje na czerwono. | Duplicate the frame and change something small, such as moving a leg. Repeat. The previous frame shows through in red.
Powiel klatkę | Duplicate frame
Mam już klatki | I have my frames
Sprawdź ruch. Tempo zmienisz polem FPS na Osi czasu 2D. | Check the motion. Change the speed with the FPS field on the 2D timeline.
Wybierz GIF, jeśli chcesz komuś wysłać animację, albo arkusz PNG do gry. | Choose GIF to send the animation to someone, or a PNG sheet for a game.
Wróć do tego kroku | Return to this step
Zamknij przewodnik | Close guide
Ożyw postać | Bring a character to life
Rysujesz jedną postać, a program ją animuje: chód, bieg, skok. | You draw one character and CappyPixel animates it: walk, run, jump.
Animacja klatka po klatce | Frame-by-frame animation
Rysujesz każdą klatkę osobno. Najprostszy sposób na krótki GIF. | You draw every frame yourself. The simplest way to a short GIF.
Sam rysunek | Just a drawing
Puste płótno, bez przewodnika. | A blank canvas, no guide.
Co chcesz zrobić? | What do you want to do?
Przewodnik u góry ekranu poprowadzi Cię krok po kroku. | The guide at the top of the screen leads you step by step.
Zobacz, jak to działa | See how it works
Gotowy rysunek kapibary. Przechodzisz cały proces: szkielet, stawy, ruch, eksport. | A finished capybara drawing. You go through the whole process: skeleton, joints, motion, export.
Skończony projekt: animowana scenka i postać z sześcioma ruchami. | A finished project: an animated scene and a character with six motions.
Otwórz projekt z pliku | Open a project file
Wróć do bieżącego projektu | Back to the current project
`;
