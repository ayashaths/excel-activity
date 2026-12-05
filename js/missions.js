// =====================================================================
//  EXCEL QUEST – mission content (Grade 5 ICT, Chapter 4, pages 48–51)
//  Questions only. The ANSWER KEYS live in the database (supabase/schema.sql)
//  so students cannot find them in the browser.
//  If you edit a question, keep its id and update the key in schema.sql.
// =====================================================================

export const MISSIONS = [
  {
    n: 1, code: 'excel-explorer', title: 'Excel Explorer', badge: 'Excel Explorer', topic: 'Why do we use Excel?',
    icon: '🧭', color: '#21a366',
    robot: 'Hi explorer! Let’s find out what Excel can do for us.',
    learn: [
      'Excel is developed by Microsoft.',
      'We use Excel to create tables and make calculations.',
      'Excel documents are tables.',
      'Excel can calculate averages.',
      'We can add borders and colours to tables.'
    ],
    questions: [
      { id: 'm1q1', type: 'mcq', prompt: 'Which company developed Microsoft Excel?',
        options: ['Google', 'Apple', 'Microsoft', 'Samsung'],
        explain: 'Excel is developed by Microsoft.' },
      { id: 'm1q2', type: 'tf', prompt: 'Excel is used to create tables.',
        explain: 'True! Creating tables is one of the main jobs of Excel.' },
      { id: 'm1q3', type: 'multi', prompt: 'Which jobs can Excel do? Tap ALL the correct answers.',
        options: ['Take photos', 'Create tables', 'Make calculations', 'Play music', 'Calculate averages', 'Apply borders and colours to tables'],
        explain: 'Excel creates tables, makes calculations, calculates averages and adds borders and colours.' },
      { id: 'm1q4', type: 'match', prompt: 'Match each Excel job with what it means. Drag (or tap) a card into each box.',
        left: ['Create tables', 'Make calculations', 'Calculate averages', 'Apply borders and colours'],
        right: [
          { id: 'p', t: 'Find the average of a group of marks' },
          { id: 'k', t: 'Make a table neat and colourful' },
          { id: 'w', t: 'Organise information in rows and columns' },
          { id: 'z', t: 'Work out answers using numbers' }
        ],
        explain: 'Tables organise information, calculations work out answers, averages find the middle value of marks, borders and colours make tables neat.' },
      { id: 'm1q5', type: 'tf', prompt: 'An Excel document looks like a storybook page with no table.',
        explain: 'False! Excel documents are tables.' },
      { id: 'm1q6', type: 'fill', prompt: 'Fill in the blank.', before: 'Excel documents are in the form of', after: '.',
        placeholder: 'type one word', explain: 'Excel documents are in the form of tables.' }
    ]
  },
  {
    n: 2, code: 'screen-detective', title: 'Screen Detective', badge: 'Screen Detective', topic: 'The welcome screen of Excel',
    icon: '🔍', color: '#1e88e5',
    robot: 'Detective, look closely at the Excel screen. Can you name every part?',
    learn: [
      '1. Main menu – gives access to the different program commands.',
      '2. Toolbar – contains commands in the form of icons.',
      '3. Document – appears in the form of a table.'
    ],
    questions: [
      { id: 'm2q1', type: 'labels', scene: 'screen',
        prompt: 'Drag (or tap) each label to the correct number on the Excel screen.',
        labels: [{ id: 'toolbar', t: 'Toolbar' }, { id: 'document', t: 'Document' }, { id: 'menu', t: 'Main menu' }],
        slots: ['1', '2', '3'],
        explain: '1 is the main menu, 2 is the toolbar, 3 is the document.' },
      { id: 'm2q2', type: 'mcq', prompt: 'Which part gives access to the different program commands?',
        options: ['Document', 'Main menu', 'Toolbar', 'Cell'],
        explain: 'The main menu gives access to the different program commands.' },
      { id: 'm2q3', type: 'hotspot', scene: 'screen', prompt: 'Tap the TOOLBAR on the Excel screen.',
        explain: 'The toolbar is the row of icons under the main menu.' },
      { id: 'm2q4', type: 'mcq', prompt: 'The toolbar contains commands in the form of…',
        options: ['Tables', 'Sentences', 'Icons', 'Numbers'],
        explain: 'The toolbar contains commands in the form of icons.' },
      { id: 'm2q5', type: 'hotspot', scene: 'screen', prompt: 'Tap the DOCUMENT on the Excel screen.',
        explain: 'The document is the big table with rows and columns.' },
      { id: 'm2q6', type: 'tf', prompt: 'In Excel, the document appears in the form of a table.',
        explain: 'True! The Excel document is a table.' }
    ]
  },
  {
    n: 3, code: 'cell-detective', title: 'Cell Detective', badge: 'Cell Master', topic: 'Elements of an Excel document',
    icon: '🧩', color: '#8e44ad',
    robot: 'Rows, columns and cells… let’s crack the code of the table!',
    learn: [
      'Columns are named with letters in alphabetical order: A, B, C…',
      'Rows are named with numbers in numerical order: 1, 2, 3…',
      'A cell forms where a row and a column meet.',
      'Sheets help us organise our work.'
    ],
    questions: [
      { id: 'm3q1', type: 'mcq', prompt: 'Columns are named using…',
        options: ['Numbers (1, 2, 3…)', 'Letters in alphabetical order (A, B, C…)', 'Colours', 'Pictures'],
        explain: 'Columns use letters in alphabetical order.' },
      { id: 'm3q2', type: 'mcq', prompt: 'Rows are named using…',
        options: ['Letters (A, B, C…)', 'Shapes', 'Numbers in numerical order (1, 2, 3…)', 'Days of the week'],
        explain: 'Rows use numbers in numerical order.' },
      { id: 'm3q3', type: 'mcq', prompt: 'Look at the green part of the spreadsheet. What is it?',
        sheet: { cols: 6, rows: 7, highlightCol: 'D' },
        options: ['A row', 'A column', 'One cell', 'A sheet'],
        explain: 'It goes from top to bottom under the letter D, so it is column D.' },
      { id: 'm3q4', type: 'cell', prompt: 'Tap the cell where column C and row 4 meet.',
        sheet: { cols: 6, rows: 7 },
        explain: 'Column C and row 4 meet at cell C4.' },
      { id: 'm3q5', type: 'match', prompt: 'Match each word with its meaning.',
        left: ['Column', 'Row', 'Cell', 'Sheet'],
        right: [
          { id: 's1', t: 'Where a row and a column meet' },
          { id: 's2', t: 'Helps organise your work' },
          { id: 's3', t: 'Named with letters: A, B, C…' },
          { id: 's4', t: 'Named with numbers: 1, 2, 3…' }
        ],
        explain: 'Columns use letters, rows use numbers, cells are where they meet, sheets organise work.' },
      { id: 'm3q6', type: 'fill', prompt: 'What is the address of the yellow cell?',
        sheet: { cols: 6, rows: 6, highlightCell: 'E2' }, before: 'The yellow cell is', after: '',
        placeholder: 'e.g. A1', explain: 'Column E + row 2 = E2. We write the letter first, then the number.' }
    ]
  },
  {
    n: 4, code: 'find-the-cell', title: 'Find the Cell', badge: 'Name Box Navigator', topic: 'Reaching a cell',
    icon: '📍', color: '#f39c12',
    robot: 'Need to jump to a cell fast? The Name Box is your teleporter!',
    learn: [
      'To reach a cell, type its address in the Name Box.',
      'Then press Enter.'
    ],
    questions: [
      { id: 'm4q1', type: 'mcq', prompt: 'To reach a cell quickly, where do you type its address?',
        options: ['The toolbar', 'The sheet tab', 'The Name Box', 'The File menu'],
        explain: 'We type the cell address in the Name Box.' },
      { id: 'm4q2', type: 'fill', prompt: 'Your target is cell C15.', before: 'In the Name Box I type', after: '',
        placeholder: 'cell address', explain: 'Type C15 in the Name Box.' },
      { id: 'm4q3', type: 'order', prompt: 'Put the steps in the correct order to reach cell C15.',
        items: [
          { id: 'e', t: 'Press Enter' },
          { id: 'c', t: 'Click in the Name Box' },
          { id: 's', t: 'Cell C15 is now selected!' },
          { id: 't', t: 'Type the address C15' }
        ],
        explain: 'Click the Name Box → type C15 → press Enter → C15 is selected.' },
      { id: 'm4q4', type: 'mcq', prompt: 'After typing the address in the Name Box, which key do you press?',
        options: ['Shift', 'Space', 'Ctrl', 'Enter'],
        explain: 'Press Enter to go to the cell.' },
      { id: 'm4q5', type: 'namebox', prompt: 'Use the Name Box to go to cell B7. Type it, then press Enter.',
        sheet: { cols: 8, rows: 20 }, explain: 'Type B7 in the Name Box and press Enter.' },
      { id: 'm4q6', type: 'namebox', prompt: 'Now jump to cell F12 using the Name Box.',
        sheet: { cols: 8, rows: 20 }, explain: 'Type F12 in the Name Box and press Enter.' }
    ]
  },
  {
    n: 5, code: 'selection-master', title: 'Selection Master', badge: 'Selection Champion', topic: 'Mastering selection',
    icon: '🏅', color: '#e74c3c',
    robot: 'Before we format, we must SELECT. Show me your selection skills!',
    learn: [
      'Click a column heading (letter) to select the whole column.',
      'Click a row heading (number) to select the whole row.',
      'Hold Ctrl and click cells to select cells that are not next to each other.',
      'Always select first, then apply formatting.',
      'Formatting a selected column changes all its cells.'
    ],
    questions: [
      { id: 'm5q1', type: 'mcq', prompt: 'How do you select a whole column?',
        options: ['Click any cell in it', 'Click its heading (the letter at the top)', 'Press Enter', 'Double-click the toolbar'],
        explain: 'Click the column heading – the letter at the top.' },
      { id: 'm5q2', type: 'mcq', prompt: 'How do you select a whole row?',
        options: ['Click its heading (the number on the left)', 'Click the File menu', 'Type in the Name Box twice', 'Click the sheet tab'],
        explain: 'Click the row heading – the number on the left.' },
      { id: 'm5q3', type: 'select', prompt: 'Select the WHOLE column C.', sheet: { cols: 6, rows: 7 },
        explain: 'Click the letter C at the top to select the whole column.' },
      { id: 'm5q4', type: 'select', prompt: 'Select the WHOLE row 3.', sheet: { cols: 6, rows: 7 },
        explain: 'Click the number 3 on the left to select the whole row.' },
      { id: 'm5q5', type: 'select', prompt: 'Select cells B2, D4 and E6 at the same time. Hold Ctrl (or switch on the Ctrl button) while you click.',
        sheet: { cols: 6, rows: 7 }, ctrl: true,
        explain: 'Hold Ctrl and click B2, D4 and E6 one by one.' },
      { id: 'm5q6', type: 'mcq', prompt: 'Which key do you hold to select cells that are NOT next to each other?',
        options: ['Shift', 'Ctrl', 'Enter', 'Space'],
        explain: 'Hold Ctrl while clicking each cell.' },
      { id: 'm5q7', type: 'mcq', prompt: 'You select column B and then choose a fill colour. What happens?',
        options: ['Only cell B1 changes', 'All the cells in column B change colour', 'Nothing happens', 'Excel closes'],
        explain: 'Formatting a selected column changes all of its cells.' }
    ]
  },
  {
    n: 6, code: 'toolbar-hunt', title: 'Toolbar Treasure Hunt', badge: 'Toolbar Expert', topic: 'Toolbar and File menu',
    icon: '🧰', color: '#16a085',
    robot: 'Treasure hunters! Find the right commands in the toolbar and the File menu.',
    learn: [
      'Toolbars let us run commands without going to the main menu.',
      'Click ONCE on a toolbar icon to run its command.',
      'File menu commands: Info, New, Open, Save, Save As, History, Print, Share, Export, Publish, Close.'
    ],
    questions: [
      { id: 'm6q1', type: 'mcq', prompt: 'Why are toolbars useful?',
        options: ['They delete your work', 'They change the screen size', 'They let you run commands without going to the main menu', 'They add new rows'],
        explain: 'Toolbars run commands without going to the main menu.' },
      { id: 'm6q2', type: 'mcq', prompt: 'How many times do you click a toolbar icon to run a command?',
        options: ['Three times', 'Once', 'Twice', 'Five times'],
        explain: 'Just one click on the icon runs the command.' },
      { id: 'm6q3', type: 'hotspot', scene: 'filemenu', prompt: 'Tap the File menu command that OPENS a workbook you saved before.',
        explain: 'Open opens an existing workbook.' },
      { id: 'm6q4', type: 'hotspot', scene: 'filemenu', prompt: 'Tap the File menu command that SAVES your workbook.',
        explain: 'Save saves your workbook.' },
      { id: 'm6q5', type: 'match', prompt: 'Match each File menu command with what it does.',
        left: ['New', 'Print', 'Save As', 'Close'],
        right: [
          { id: 'f1', t: 'Close the workbook' },
          { id: 'f2', t: 'Save a copy with a new name' },
          { id: 'f3', t: 'Start a new blank workbook' },
          { id: 'f4', t: 'Send the workbook to a printer' }
        ],
        explain: 'New starts a workbook, Print prints, Save As saves a copy with a new name, Close closes it.' },
      { id: 'm6q6', type: 'multi', prompt: 'Which of these are File menu commands? Tap ALL the correct answers.',
        options: ['Share', 'Dance', 'Export', 'Paint', 'Publish', 'History', 'Jump'],
        explain: 'Share, Export, Publish and History are File menu commands.' },
      { id: 'm6q7', type: 'hotspot', scene: 'toolbar', prompt: 'Toolbar challenge! Tap the icon that adds BORDERS to a table.',
        explain: 'The Borders icon looks like a small square divided into a grid.' }
    ]
  }
];

export const missionByNumber = n => MISSIONS.find(m => m.n === n);

// Names shown for clickable areas in the pictures
export const REGION_NAMES = {
  menu: 'Main menu', toolbar: 'Toolbar', document: 'Document', namebox: 'Name Box',
  formula: 'Formula bar', sheets: 'Sheet tabs', title: 'Title bar',
  bold: 'Bold', italic: 'Italic', underline: 'Underline', borders: 'Borders',
  fill: 'Fill colour', fontcolor: 'Font colour', center: 'Center'
};

export const FILE_MENU = ['Info', 'New', 'Open', 'Save', 'Save As', 'History', 'Print', 'Share', 'Export', 'Publish', 'Close'];
