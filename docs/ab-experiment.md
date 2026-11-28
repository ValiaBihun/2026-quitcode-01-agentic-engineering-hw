# A/B експеримент промптів — Task 4 (бонус)

**Підзадача:** додати лічильник помилок (mistake counter) до вже готового судоку-застосунку.
**Метод:** два незалежні агенти (Claude Code, та сама модель Sonnet 5, той самий стартовий
коміт `53a29bb`), кожен у власному ізольованому git worktree — без спільної історії розмови
і без доступу один до одного. Кожному дали рівно один промпт і сказали не питати уточнень.

## Промпт A (базовий)

> Add a mistake counter to the Sudoku game.

## Промпт B (структурований)

> **Role:** You are a senior frontend engineer working on this Next.js + Porsche Design
> System Sudoku app.
>
> **Context:** The app is a 6x6 Sudoku game. `app/components/SudokuGame.tsx` orchestrates
> all game state via a single `useReducer`. Conflicting duplicate digits (same row/column/2x3
> box) are already computed live via `computeConflicts()` in `app/lib/sudoku.ts` and
> highlighted in the UI. Right now there's no running count of how many mistakes the player
> has made.
>
> **Task:** Add a mistake counter that increments each time the player's input creates a NEW
> conflict that wasn't there before (not every keystroke that happens to be wrong, and not
> double-counted just because one bad digit conflicts with two other cells at once), and
> resets to zero whenever a new game starts (New Game button or difficulty change).
>
> **Constraints:**
> - Build any UI addition from existing Porsche Design System components (no hand-rolled CSS
>   for chrome elements) — follow the same patterns already used in this codebase (e.g.
>   `GameStatus.tsx`, `GameTimer.tsx`).
> - Follow the existing reducer-based state pattern in `SudokuGame.tsx` — don't introduce a
>   separate untracked piece of state for something that affects game outcome/scoring.
>
> **Acceptance criteria:**
> - The mistake count is visibly displayed near the existing timer/status area.
> - `npm run lint` and `npm run build` both pass with zero errors/warnings.
> - Entering a digit that creates a new conflict increments the counter by exactly 1;
>   starting a new game resets it to 0; erasing and re-entering the same wrong digit in the
>   same cell doesn't inflate the count arbitrarily.
>
> **Output format:** Implement the change directly in the codebase; give a short summary of
> what changed and confirm lint/build pass.

## Результати

| | Промпт A (базовий) | Промпт B (структурований) |
|---|---|---|
| Визначення "помилки" | цифра ≠ значення в прихованому розв'язку | клітинка перейшла з "без конфлікту" в "конфлікт" (той самий `computeConflicts`, що вже підсвічує дублікати на дошці) |
| Скидання при новій грі | ✅ | ✅ |
| Явний захист від подвійного рахунку | не актуально для цього визначення | ✅ (перевіряє перехід лише редагованої клітинки, а не кількість "спалахнулих" конфліктів) |
| Візуальний фідбек | "Mistakes N" | "Mistakes N" + червоний колір після першої помилки (`color="error"` з PDS) |
| Нових файлів / змінено | 1 новий + 2 змінено | 1 новий + 2 змінено |
| Спроб до зеленого lint/build | 1 (з першого разу) | 1 (з першого разу) |
| Токенів субагента | ≈94 100 | ≈128 900 |
| Викликів інструментів | 40 | 84 |
| Тривалість | ≈5 хв | ≈11 хв |
| `npm run lint` / `npm run build` (перевірено незалежно мною повторно) | ✅ чисто | ✅ чисто |

### Найцікавіша розбіжність — не "чи запрацювало", а ЩО саме воно вважає "помилкою"

Обидва варіанти пройшли lint і build без жодної помилки **з першої спроби** — модель
достатньо сильна, щоб написати робочий, стилістично консистентний код навіть з мінімальним
промптом. Різниця проявилась не в "працює/не працює", а в тому, яку саме поведінку продукту
кожен агент обрав там, де я (автор промпту) не наполіг на конкретному визначенні.

Перевірив це не здогадкою, а окремим скриптом, що прогнав обидві політики (виписані буквально
з дифів агентів) на одному й тому самому реально згенерованому пазлі: гравець вводить
**неправильну** цифру в порожню клітинку, яка ще **не** дублюється в її рядку/стовпці/боксі
(тобто на дошці візуально нічого не підсвічується як помилка).

```
Сценарій: клітинка (рядок 1, стовпець 2), правильна цифра — 3.
Гравець вводить 6 — неправильно, але конфлікту в рядку/стовпці/боксі ще немає.

Промпт A (звірка з розв'язком):     isMistake = true
Промпт B (звірка з конфліктами):    isMistake = false
```

Це не питання "хто правий" — обидва рішення коректні *за своїм власним визначенням*. Але з
погляду гравця поведінка з Промпту B послідовніша: лічильник росте тільки тоді, коли гравець
сам міг би побачити помилку на дошці (той самий механізм підсвітки конфліктів, що вже є в
застосунку). Промпт A рахує "помилку", якої гравець фізично ще не бачить на екрані — а це вже
питання довіри гравця до цифри в лічильнику.

Структурований промпт **напрямив** агента до цього узгодженого визначення двома конкретними
речами: (1) явно назвав існуючий механізм (`computeConflicts()`, "already ... highlighted in
the UI") і (2) явно проговорив крайовий випадок (не подвоювати рахунок, коли одна цифра
конфліктує одразу з двома клітинками). Базовий промпт не сказав жодного з цього — і агент
(цілком розумно) обрав інше, вже наявне в коді джерело істини: розв'язок пазла, який
використовується для Hint.

### Несподіванка: структурований прогін коштував БІЛЬШЕ токенів/часу — і це важливе застереження

Наївно можна було б очікувати навпаки: детальний промпт = менше "роздумів" агента = дешевше.
Тут структурований прогін використав приблизно на 37% більше токенів і вдвічі більше часу.
Але це **не тому, що сама специфікація була складнішою для реалізації** — код в обох випадках
написали за один прохід без відкату. Причина — побічна: агент Промпту B натрапив на
дев-сервер прев'ю, який (через паралельну роботу в іншій сесії) обслуговував інший, застарілий
воркtree, і зібраний бандл не містив нового компонента; агент витратив частину викликів
інструментів, щоб з'ясувати, що це ізоляція інструментів середовища, а не баг у його коді, і
замінив перевірку на греп скомпільованого `out/`.

**Висновок з цього:** не можна напряму порівнювати "вартість" двох промптів лише за
токенами одного прогону — випадкові фактори середовища (тут: конфлікт дев-серверів між
паралельними сесіями) можуть домінувати над різницею, яку насправді вносить якість промпту.
Чесний висновок "структурований промпт коштує дорожче" тут був би оманливим без цього
застереження.

## Висновок

Для добре окресленого, не критичного до неоднозначності запиту ("просто лічильник") сучасна
модель видає робочий, чистий код з обох типів промптів з першої спроби — структурованість тут
не рятує від "не працює", бо базовий сценарій і так не був складним. Реальна цінність
структурованого промпту проявилась не в якості коду самого по собі, а в **точності
відповідності неявному наміру продукту**: коли в промпті явно названо існуючий механізм і явно
проговорено крайовий випадок, результат узгоджується з рештою застосунку так, як базовий
промпт гарантувати не міг — просто тому, що йому не було чого "вирівнювати". А токени й час
одного прогону виявились ненадійною метрикою вартості "промпт проти промпту", якщо не
ізолювати сторонні фактори середовища.

---

Обидва варіанти залишено незакомоченими в окремих git worktree для довідки
(`.claude/worktrees/agent-aeae382c0b83a14c1` — Промпт A,
`.claude/worktrees/agent-ac9f03a3044cbee7b` — Промпт B); жоден не влито в робочу гілку.

---

# Повтор на новій задачі: X-wing у розв'язувачі (28.11)

Порада з повторної перевірки 28.11: повторити обидва типи промптів на новій задачі, де тести
розв'язувача дадуть об'єктивний критерій якості. Перший експеримент мав один замір і
суб'єктивне порівняння («яке визначення помилки краще»); тут обидва результати прогнано
однаковим незалежним скриптом.

**Задача:** додати прийом X-wing у логічний розв'язувач (`app/lib/solver.ts`).
**Метод:** два агенти Claude Code (Sonnet), кожен у власному git worktree від одного коміту
`69bdde6`, з уже встановленими залежностями. Обидва отримали однакову коротку обгортку
(«працюй лише у своїй теці, не питай уточнень, не запускай dev-сервер, не коміть»), а після
неї — свій промпт. Dev-сервер заборонено обом, бо в першому експерименті саме конфлікт
dev-серверів зіпсував порівняння вартості.

**Перша спроба не вдалась, і це теж результат.** Автоматичні worktree створились від `main`,
де розв'язувача ще немає. Агент зі структурованим промптом це помітив за 7 викликів і
зупинився: у промпті були названі `solver.ts`, `relevantPairs`, `hint.ts`, а їх у теці не було.
Агент із базовим промптом нічого не перевіряв і почав дописувати X-wing у старий
`sudoku.ts`. Цей прогін зупинено й відкинуто; обидва агенти перезапущено в worktree від
правильного коміту. Структурований промпт тут спрацював як перевірка середовища: коли
промпт називає конкретні файли, агент помічає, що працює не з тим кодом.

## Промпт A (базовий)

> Add the X-wing technique to the Sudoku solver.

## Промпт B (структурований)

> **Role:** You are a senior TypeScript engineer working on this Next.js + Porsche Design
> System Sudoku app (6x6 and 9x9 grids).
>
> **Context:** `app/lib/solver.ts` is a human-style logical solver that never guesses. It knows
> naked singles, hidden singles and naked pairs. `findNextStep` looks for a single; if there is
> none, it applies one naked pair (an elimination on the candidate bitmasks) and tries again;
> `relevantPairs` keeps only the pairs the found single depends on, and `explainStep` turns the
> step into the text of the Hint button (`app/lib/hint.ts`). `solveLogically` also rates each
> puzzle in the UI by the techniques it needed (`TECHNIQUE_ORDER` / `TECHNIQUE_LABELS`): a third
> of hard 9x9 puzzles currently stop with "Needs more than singles and pairs". Tests live in
> `app/tests/solver.test.ts` and `app/tests/hint.test.ts` and run with `npm test`.
>
> **Task:** Add X-wing as a fourth technique. An X-wing on digit d: in two rows, d is possible in
> exactly the same two columns, so d is removed from those two columns in every other row (and
> the same with rows and columns swapped). Like a naked pair, it only eliminates candidates and
> never places a digit itself; the solver tries it only after singles and naked pairs fail.
>
> **Constraints:**
> - Keep the solver sound: it must never remove a candidate that is the solution digit, and never
>   guess.
> - Treat an X-wing like a pair in the step: record what it eliminated, keep it in the step only
>   if the found single depends on it (extend `relevantPairs` or its equivalent), and explain it
>   in plain words in `explainStep` (which digit, which rows, which columns).
> - The rating must count the new technique (`TECHNIQUE_ORDER`, `TECHNIQUE_LABELS`), and the
>   hint fallback text in `hint.ts` must stop claiming only singles and pairs exist.
> - Do not change the behaviour of the existing techniques or of the UI components.
>
> **Acceptance criteria:**
> - A hand-made position where only an X-wing unlocks the next single: the test proves the
>   single is found, the X-wing is in the step, and the explanation names the digit, rows and
>   columns.
> - A soundness test on generated 9x9 puzzles: every digit the solver places equals the unique
>   solution.
> - All existing tests still pass; `npm test`, `npm run lint` and `npm run build` pass with zero
>   errors.
>
> **Output format:** Implement the change directly in the codebase; reply with a short summary of
> what changed, the new tests, and the results of `npm test`, lint and build.

## Як міряли

Один набір із 700 пазлів згенеровано заздалегідь (300 hard 9×9, 200 medium 9×9, 200 hard 6×6),
і на ньому прогнано поточний розв'язувач та обидва варіанти. Скрипт рахує: чи кожна поставлена
цифра збігається з розв'язком, скільки пазлів розв'язано без вгадування, і що повертає кнопка
Hint, якщо натискати її до кінця на кожному hard 9×9. Скрипти й обидва дифи лежать у
[`docs/ab-xwing/`](./ab-xwing/). Щоб повторити, з теки `app/`:
`npx tsx ../docs/ab-xwing/make-puzzles.mts "$(pwd)/lib" puzzles.json`, потім для кожного
варіанта `npx tsx ../docs/ab-xwing/measure.mts "$(pwd)/lib" puzzles.json A`. Генератор
випадковий, тож на новому наборі числа будуть трохи інші; порівнювати варіанти треба на одному
наборі.

## Результати

| | До X-wing | Промпт A | Промпт B |
|---|---|---|---|
| hard 9×9 розв'язано логікою | 193 / 300 | 199 / 300 | 199 / 300 |
| medium 9×9 | 184 / 200 | 186 / 200 | 186 / 200 |
| hard 6×6 | 198 / 200 | 198 / 200 | 198 / 200 |
| Хибних цифр (розв'язувач і Hint) | 0 | 0 | 0 |
| Hint відкриває цифру без пояснення (hard 9×9) | 173 | 167 | 167 |
| Кроків Hint із поясненням X-wing | — | 12 | 12 |
| Тип кроку, який Hint повертає для цих 12 | — | `nakedSingle` 7, `hiddenSingle` 2, `nakedPair` 3 | `xWing` 12 |
| Текст, коли нічого не працює | «No single or pair applies» | без змін, тепер неправда | «No single, pair or X-wing applies» |
| Рейтинг пазла в UI | «Needs more than singles and pairs» | без змін, тепер неправда | «…singles, pairs and X-wings» |
| Змінено файлів | — | 2 (`solver.ts`, тест) | 4 (`solver.ts`, `hint.ts`, `SudokuGame.tsx`, тест) |
| Нових тестів | — | 2: ручна позиція; коректність на 400 hard 9×9 і що X-wing хоч раз трапився | 4: X-wing по рядках, по стовпцях, рейтинг, коректність на 180 пазлах 9×9 |
| `npm test` / lint / build (перевірено незалежно) | 69 ✅ | 71 ✅ / ✅ / ✅ | 73 ✅ / ✅ / ✅ |
| Токенів агента | — | ≈86 900 | ≈93 300 |
| Викликів інструментів | — | 21 | 26 |
| Тривалість | — | ≈4,2 хв | ≈3,6 хв |

### Головне: алгоритм однаковий, різниця на стиках

Саме ядро обидва агенти написали однаково добре. На всіх 700 пазлах результати збіглися до
одиниці, хибних цифр немає, і навіть тексти пояснень майже однакові. Тести розв'язувача, які
порада пропонувала як об'єктивний критерій, ці варіанти **не розрізнили**: обидва зелені.

Різниця з'явилась там, де розв'язувач стикається з рештою застосунку, і жоден тест розв'язувача
її не ловить:

- **Hint неправильно називає прийом.** У варіанті A для всіх 12 кроків із X-wing кнопка Hint
  повертає тип `nakedSingle`, `hiddenSingle` або `nakedPair`, бо `hint.ts` знає лише про пари.
  Зараз UI цей тип не показує, тож гравець не помітить, але дані вже неправдиві.
- **Два тексти тепер кажуть неправду.** Підказка «No single or pair applies» і рейтинг «Needs
  more than singles and pairs» лишилися як були, хоча прийомів уже три.

Варіант B зробив усі три речі, бо промпт їх прямо назвав: `hint.ts`, `TECHNIQUE_LABELS`, текст
запасної підказки. Це та сама закономірність, що й у першому експерименті: структурований
промпт виграє не якістю коду, а тим, що результат узгоджується з рештою застосунку там, де
базовий промпт про цю решту нічого не сказав.

Варіант B при цьому зачепив `SudokuGame.tsx`, хоча промпт просив не змінювати поведінку UI.
Змінився лише рядок рейтингу, без зміни поведінки, і агент сам про це написав у звіті. Без цього
правка рейтингу була б неможлива, тож це суперечність у моєму промпті, а не помилка агента.

Є й місце, де базовий варіант кращий: його тест коректності вимагає, щоб у згенерованих пазлах
X-wing хоч раз трапився. Тест B цього не вимагає, і агент B сам це визнав: його тест пройшов би,
навіть якби X-wing ніколи не спрацьовував.

### Вартість

Цього разу різниця в токенах невелика (+7% для B), а B навіть швидший. У першому експерименті B
коштував на 37% більше через збій середовища. Тепер середовище однакове для обох (залежності
встановлені, dev-сервер заборонено), і довгий структурований промпт майже нічого не додав до
вартості.

## Висновок після двох замірів

Обидва експерименти кажуть одне: сучасна модель пише робоче ядро з короткого промпту, а
структурований промпт потрібен для стиків. Він називає місця, які мають змінитися разом із
ядром: тексти, типи, рейтинг. Без цього агент робить рівно те, що сказано, і лишає застосунок
трохи неузгодженим. Тести, що перевіряють лише ядро, такої неузгодженості не бачать. Тому
критерії приймання у промпті варто писати й для стиків, а не лише для алгоритму.

Жоден варіант не влито в робочу гілку: X-wing — тема експерименту, а не частина здачі. Обидва
дифи збережено в [`docs/ab-xwing/`](./ab-xwing/).
