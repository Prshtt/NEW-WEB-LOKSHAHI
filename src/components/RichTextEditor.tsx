import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Bold, Italic, Underline, Strikethrough,
  Highlighter, Palette, Type, AlignLeft,
  AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Quote, Link as LinkIcon,
  Unlink, RotateCcw, RotateCw, RemoveFormatting,
  Minus, Code, Eye
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  minHeight?: string;
  className?: string;
  helperText?: string;
}

const TEXT_COLORS = [
  { name: 'Red (लाल रंग)', color: '#ED1018' },
  { name: 'Dark Red (गडद लाल)', color: '#991b1b' },
  { name: 'Lokshahi Blue (निळा)', color: '#0737A5' },
  { name: 'Green (हिरवा)', color: '#16a34a' },
  { name: 'Orange (केशरी)', color: '#ea580c' },
  { name: 'Purple (जांभळा)', color: '#7c3aed' },
  { name: 'Charcoal (काळा)', color: '#1e293b' },
];

const HIGHLIGHT_COLORS = [
  { name: 'Yellow (पिवळा हायलाइट)', color: '#fef08a' },
  { name: 'Amber (केशरी हायलाइट)', color: '#fed7aa' },
  { name: 'Green (हिरवा हायलाइट)', color: '#bbf7d0' },
  { name: 'Cyan (निळसर हायलाइट)', color: '#bae6fd' },
  { name: 'Pink (गुलाबी हायलाइट)', color: '#fbcfe8' },
];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  label,
  placeholder = 'बातमीचा मजकूर येथे लिहा किंवा पेस्ट करा...',
  minHeight = '220px',
  className = '',
  helperText,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [showHtmlSource, setShowHtmlSource] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [showHeadingMenu, setShowHeadingMenu] = useState(false);
  const [showFontSizeMenu, setShowFontSizeMenu] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const savedRangeRef = useRef<Range | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const isInternalChangeRef = useRef(false);

  // Sync value from props to contentEditable div only when changed externally
  useEffect(() => {
    if (!editorRef.current) return;
    if (isInternalChangeRef.current) {
      isInternalChangeRef.current = false;
      return;
    }
    const currentHtml = editorRef.current.innerHTML;
    if (currentHtml !== value) {
      editorRef.current.innerHTML = value || '';
      updateStats(value || '');
    }
  }, [value]);

  const updateStats = (text: string) => {
    // Strip tags for accurate word/char counts
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = text;
    const plain = tempDiv.textContent || tempDiv.innerText || '';
    setCharCount(plain.length);
    const words = plain.trim().split(/\s+/).filter(Boolean);
    setWordCount(words.length);
  };

  const handleInput = () => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    isInternalChangeRef.current = true;
    onChange(html);
    updateStats(html);
  };

  // Safe command executor preserving cursor and focus
  const executeCommand = useCallback((command: string, arg: string | undefined = undefined) => {
    if (showHtmlSource) return;
    if (editorRef.current) {
      editorRef.current.focus();
    }
    try {
      document.execCommand(command, false, arg);
    } catch (e) {
      console.warn('execCommand failed for:', command, e);
    }
    handleInput();
  }, [showHtmlSource]);

  // Apply custom text color
  const applyTextColor = (color: string) => {
    executeCommand('foreColor', color);
    setShowColorPicker(false);
  };

  // Apply highlight (background) color
  const applyHighlight = (color: string) => {
    // Try hiliteColor first, fallback to backColor
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const success = document.execCommand('hiliteColor', false, color);
    if (!success) {
      document.execCommand('backColor', false, color);
    }
    setShowHighlightPicker(false);
    handleInput();
  };

  const removeHighlight = () => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    document.execCommand('removeFormat', false, undefined);
    setShowHighlightPicker(false);
    handleInput();
  };

  // Heading formatting
  const applyHeading = (tag: string) => {
    executeCommand('formatBlock', `<${tag}>`);
    setShowHeadingMenu(false);
  };

  // Font size formatting (1 to 7 or custom style)
  const applyFontSize = (size: string) => {
    executeCommand('fontSize', size);
    setShowFontSizeMenu(false);
  };

  // Open inline link insertion popover while saving current editor selection
  const handleInsertLink = () => {
    if (showHtmlSource) return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }
    setShowColorPicker(false);
    setShowHighlightPicker(false);
    setShowHeadingMenu(false);
    setShowFontSizeMenu(false);
    setLinkUrlInput('https://');
    setShowLinkInput((prev) => !prev);
  };

  const handleApplyLink = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = linkUrlInput.trim();
    if (cleaned && cleaned !== 'https://') {
      if (editorRef.current) {
        editorRef.current.focus();
      }
      if (savedRangeRef.current) {
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(savedRangeRef.current);
        }
      }
      executeCommand('createLink', cleaned);
    }
    setShowLinkInput(false);
    savedRangeRef.current = null;
  };

  // Quick 1-click RED highlight/text button
  const handleQuickRed = (e: React.MouseEvent) => {
    e.preventDefault();
    applyTextColor('#ED1018');
  };

  // Quick 1-click YELLOW highlight button
  const handleQuickYellowHighlight = (e: React.MouseEvent) => {
    e.preventDefault();
    applyHighlight('#fef08a');
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            {label}
          </label>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span>{wordCount} शब्द ({charCount} अक्षरे)</span>
            <button
              type="button"
              onClick={() => setShowHtmlSource(!showHtmlSource)}
              className="inline-flex items-center gap-1 text-[#0737A5] dark:text-blue-400 hover:underline cursor-pointer font-medium ml-2"
              title="Toggle HTML code view"
            >
              {showHtmlSource ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Visual Mode</span>
                </>
              ) : (
                <>
                  <Code className="w-3.5 h-3.5" />
                  <span>HTML Source</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Editor Container */}
      <div className="border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs focus-within:ring-2 focus-within:ring-[#0737A5] transition">
        
        {/* Formatting Toolbar */}
        <div className="bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 p-1.5 flex flex-wrap items-center gap-1 select-none text-slate-700 dark:text-slate-200">
          
          {/* Quick Highlight & Red Actions (Frequently requested) */}
          <div className="flex items-center gap-1 pr-1 border-r border-slate-300 dark:border-slate-700 mr-1">
            <button
              type="button"
              onMouseDown={handleQuickRed}
              title="लाल रंग लावा (Red Text Color)"
              className="px-2 py-1 rounded bg-red-100 dark:bg-red-950/60 text-[#ED1018] dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/80 font-black text-xs flex items-center gap-1 cursor-pointer transition shadow-xs border border-red-300 dark:border-red-800"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#ED1018]"></span>
              <span>Red Text</span>
            </button>

            <button
              type="button"
              onMouseDown={handleQuickYellowHighlight}
              title="पिवळा हायलाइट (Yellow Highlight)"
              className="px-2 py-1 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-900/80 font-bold text-xs flex items-center gap-1 cursor-pointer transition shadow-xs border border-amber-300 dark:border-amber-800"
            >
              <Highlighter className="w-3 h-3 text-amber-700 dark:text-amber-300" />
              <span>Highlight</span>
            </button>
          </div>

          {/* Heading Dropdown */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setShowHeadingMenu(!showHeadingMenu);
                setShowFontSizeMenu(false);
                setShowColorPicker(false);
                setShowHighlightPicker(false);
              }}
              className="px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              title="Heading Style (शीर्षक शैली)"
            >
              <Type className="w-3.5 h-3.5 text-slate-500" />
              <span>Style</span>
            </button>

            {showHeadingMenu && (
              <div className="absolute left-0 top-full mt-1 w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-1 z-30">
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyHeading('p'); }}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  सामान्य मजकूर (Normal)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyHeading('h2'); }}
                  className="w-full text-left px-3 py-1.5 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  मोठे शीर्षक (Heading 2)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyHeading('h3'); }}
                  className="w-full text-left px-3 py-1.5 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  उपशीर्षक (Heading 3)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyHeading('h4'); }}
                  className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  लहान शीर्षक (Heading 4)
                </button>
              </div>
            )}
          </div>

          {/* Font Size Dropdown */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setShowFontSizeMenu(!showFontSizeMenu);
                setShowHeadingMenu(false);
                setShowColorPicker(false);
                setShowHighlightPicker(false);
              }}
              className="px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              title="Font Size (फॉन्ट आकार)"
            >
              <span>Size</span>
            </button>

            {showFontSizeMenu && (
              <div className="absolute left-0 top-full mt-1 w-36 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-1 z-30">
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyFontSize('2'); }}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Small (बारीक)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyFontSize('3'); }}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer font-normal"
                >
                  Normal (नॉर्मल)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyFontSize('5'); }}
                  className="w-full text-left px-3 py-1.5 text-base hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer font-bold"
                >
                  Large (मोठा)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); applyFontSize('6'); }}
                  className="w-full text-left px-3 py-1.5 text-lg hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer font-black"
                >
                  Extra Large (अतिमोठा)
                </button>
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          {/* Bold, Italic, Underline, Strike */}
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('bold'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Bold (Ctrl+B) - ठळक"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('italic'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Italic (Ctrl+I) - तिरपे"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('underline'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Underline (Ctrl+U) - अधोरेखित"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('strikeThrough'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Strikethrough - खोडणे"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          {/* Color Palette Dropdown */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setShowColorPicker(!showColorPicker);
                setShowHighlightPicker(false);
                setShowHeadingMenu(false);
                setShowFontSizeMenu(false);
              }}
              className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
              title="Text Color Palette (अक्षरांचा रंग)"
            >
              <Palette className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            </button>

            {showColorPicker && (
              <div className="absolute left-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-2 z-30 space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">
                  अक्षरांचा रंग निवडा
                </p>
                <div className="grid grid-cols-4 gap-1.5 p-1">
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c.color}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyTextColor(c.color);
                      }}
                      title={c.name}
                      className="w-8 h-8 rounded-md border border-slate-300 dark:border-slate-600 flex items-center justify-center transition hover:scale-110 cursor-pointer"
                      style={{ backgroundColor: c.color }}
                    />
                  ))}
                </div>
                <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between px-1">
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">Custom Color:</span>
                  <input
                    type="color"
                    onChange={(e) => applyTextColor(e.target.value)}
                    className="w-6 h-6 rounded border cursor-pointer"
                    title="Choose custom color"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Highlight Palette Dropdown */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setShowHighlightPicker(!showHighlightPicker);
                setShowColorPicker(false);
                setShowHeadingMenu(false);
                setShowFontSizeMenu(false);
              }}
              className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
              title="Marker Highlight (हायलाइटर)"
            >
              <Highlighter className="w-3.5 h-3.5 text-amber-500" />
            </button>

            {showHighlightPicker && (
              <div className="absolute left-0 top-full mt-1 w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-2 z-30 space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">
                  हायलाइटर रंग
                </p>
                <div className="flex flex-wrap gap-1.5 p-1">
                  {HIGHLIGHT_COLORS.map((h) => (
                    <button
                      key={h.color}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyHighlight(h.color);
                      }}
                      title={h.name}
                      className="w-7 h-7 rounded border border-slate-300 dark:border-slate-600 transition hover:scale-110 cursor-pointer"
                      style={{ backgroundColor: h.color }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    removeHighlight();
                  }}
                  className="w-full text-center py-1 text-[11px] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer font-medium"
                >
                  हायलाइट काढा (Clear Highlight)
                </button>
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          {/* Alignment */}
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyLeft'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Align Left"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyCenter'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Align Center"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyRight'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Align Right"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyFull'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Justify"
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          {/* Lists & Quotes */}
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertUnorderedList'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Bullet List (मुद्देसूद यादी)"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertOrderedList'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Numbered List (क्रमांक यादी)"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); applyHeading('blockquote'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Quote Box (महत्त्वाचे विधान)"
          >
            <Quote className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          {/* Links & Divider */}
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); handleInsertLink(); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Insert Link (लिंक जोडा)"
          >
            <LinkIcon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('unlink'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Remove Link (लिंक काढा)"
          >
            <Unlink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertHorizontalRule'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Horizontal Divider Line (रेषा जोडा)"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          {/* Undo / Redo / Clear formatting */}
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('undo'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Undo (Ctrl+Z)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('redo'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-slate-800 dark:text-slate-100"
            title="Redo (Ctrl+Y)"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('removeFormat'); }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer text-red-500 hover:text-red-700"
            title="Remove Formatting (सर्व स्टाइल काढून टाका)"
          >
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>
        </div>

        {showLinkInput && !showHtmlSource && (
          <div className="bg-blue-50/90 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-3 py-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-[#0737A5] dark:text-blue-400">URL लिंक जोडा:</span>
            <input
              type="url"
              value={linkUrlInput}
              onChange={(e) => setLinkUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyLink();
                } else if (e.key === 'Escape') {
                  setShowLinkInput(false);
                }
              }}
              placeholder="https://example.com"
              className="flex-1 min-w-[180px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0737A5]"
              autoFocus
            />
            <button
              type="button"
              onClick={() => handleApplyLink()}
              className="px-3 py-1 rounded bg-[#0737A5] hover:bg-blue-800 text-white font-bold cursor-pointer"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLinkInput(false);
                savedRangeRef.current = null;
              }}
              className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Editor Body */}
        {showHtmlSource ? (
          <textarea
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              updateStats(e.target.value);
            }}
            style={{ minHeight }}
            className="w-full p-4 font-mono text-xs bg-slate-900 text-emerald-400 focus:outline-none resize-y"
            placeholder="<html>...</html>"
          />
        ) : (
          <div
            ref={editorRef}
            contentEditable
            onInput={handleInput}
            onCompositionEnd={handleInput}
            onBlur={handleInput}
            style={{ minHeight }}
            data-placeholder={placeholder}
            className="rich-text-content w-full p-4 text-sm sm:text-base leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none overflow-y-auto empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400 empty:before:pointer-events-none"
          />
        )}
      </div>

      {helperText && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {helperText}
        </p>
      )}
    </div>
  );
};
