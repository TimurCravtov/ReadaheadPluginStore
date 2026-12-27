// src/defaults.ts
/**
* Gets the original marked default options.
*/
function _getDefaults() {
	return {
		async: false,
		breaks: false,
		extensions: null,
		gfm: true,
		hooks: null,
		pedantic: false,
		renderer: null,
		silent: false,
		tokenizer: null,
		walkTokens: null
	};
}
let _defaults = _getDefaults();
// src/rules.ts
const noopTest = { exec: () => null };
function cachedIndentRegex(createRegex) {
	const cache = [];
	return (indent) => {
		const cacheIndex = Math.max(0, Math.min(3, indent - 1));
		let regex = cache[cacheIndex];
		if (!regex) {
			regex = createRegex(cacheIndex);
			cache[cacheIndex] = regex;
		}
		return regex;
	};
}
function edit(regex, opt = "") {
	let source = typeof regex === "string" ? regex : regex.source;
	const obj = {
		replace: (name, val) => {
			let valSource = typeof val === "string" ? val : val.source;
			valSource = valSource.replace(other.caret, "$1");
			source = source.replace(name, valSource);
			return obj;
		},
		getRegex: () => {
			return new RegExp(source, opt);
		}
	};
	return obj;
}
const supportsLookbehind = ((a = "") => {
	try {
		return !!new RegExp("(?<=1)(?<!1)" + a);
	} catch {
		return false;
	}
})();
const gfmTableHeader = "^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)";
const other = {
	codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm,
	listInterruptsParagraph: /^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/,
	outputLinkReplace: /\\([\[\]])/g,
	indentCodeCompensation: /^( {1,3})(?:`{3}|~{3})/,
	beginningSpace: /^[ \t]{1,3}/,
	endingHash: /#$/,
	startingSpaceChar: /^ /,
	endingSpaceChar: / $/,
	endingSpaceTabChar: /[ \t]$/,
	nonSpaceChar: /[^ ]/,
	newLineCharGlobal: /\n/g,
	tabCharGlobal: /\t/g,
	leadingSpaceTab: /^[ \t]+/,
	multipleSpaceGlobal: /\s+/g,
	multipleSpaceTabGlobal: /[ \t\r\n]+/g,
	blankLine: /^[ \t]*$/,
	doubleBlankLine: /\n[ \t]*\n[ \t]*$/,
	textIndentedContinuation: /^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/,
	blockquoteStart: /^ {0,3}>/,
	blockquoteSetextReplace: /\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g,
	blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm,
	blockquoteMarkerWhitespace: /^( {0,3}>)(\t[ \t]*)/gm,
	blockquoteFenceOpen: /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/,
	blockquoteFenceClose: /^ {0,3}(`{3,}|~{3,})[ \t]*$/,
	blockquoteListItemStart: /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/,
	nestedBlockMarker: /^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/,
	listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g,
	listIsTask: /^\[[ xX]\][ \t]+\S/,
	listReplaceTask: /^\[[ xX]\][ \t]+/,
	listTaskCheckbox: /\[[ xX]\]/,
	anyLine: /\n.*\n/,
	hrefBrackets: /^<(.*)>$/,
	tableHeader: new RegExp(gfmTableHeader + "(?:\\n|$)"),
	tableDelimiter: /[:|]/,
	tableAlignChars: /^\||\| *$/g,
	tableRowBlankLine: /\n[ \t]*$/,
	tableAlignRight: /^ *-+: *$/,
	tableAlignCenter: /^ *:-+: *$/,
	tableAlignLeft: /^ *:-+ *$/,
	startATag: /^<a /i,
	endATag: /^<\/a>/i,
	startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i,
	endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i,
	startAngleBracket: /^</,
	endAngleBracket: />$/,
	pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/,
	unicodeAlphaNumeric: /[\p{L}\p{N}]/u,
	numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/,
	numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,
	escapeTest: /[&<>"']/,
	escapeReplace: /[&<>"']/g,
	escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,
	escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,
	caret: /(^|[^\[])\^/g,
	percentDecode: /%25/g,
	findPipe: /\|/g,
	splitPipe: / \|/,
	slashPipe: /\\\|/g,
	carriageReturn: /\r\n|\r/g,
	spaceLine: /^ +$/gm,
	notSpaceStart: /^\S*/,
	endingNewline: /\n$/,
	listItemRegex: (bull) => new RegExp(`^( {0,3}${bull})((?:[\t ][^\\n]*)?(?:\\n|$))`),
	nextBulletRegex: cachedIndentRegex((indent) => new RegExp(`^ {0,${indent}}(?:[*+-]|\\d{1,9}[.)])((?:[ \t][^\\n]*)?(?:\\n|$))`)),
	hrRegex: cachedIndentRegex((indent) => new RegExp(`^ {0,${indent}}((?:-[ \t]*){3,}|(?:_[ \t]*){3,}|(?:\\*[ \t]*){3,})(?:\\n+|$)`)),
	fencesBeginRegex: cachedIndentRegex((indent) => new RegExp(`^ {0,${indent}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)),
	headingBeginRegex: cachedIndentRegex((indent) => new RegExp(`^ {0,${indent}}#{1,6}(?:\\s|$)`)),
	pedanticHeadingBeginRegex: cachedIndentRegex((indent) => new RegExp(`^ {0,${indent}}#`)),
	htmlBeginRegex: cachedIndentRegex((indent) => new RegExp(`^ {0,${indent}}(?:</?(?:${_tag})(?:[ \\t]+|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")),
	blockquoteBeginRegex: cachedIndentRegex((indent) => new RegExp(`^ {0,${indent}}>`)),
	nestedContainerMarkers: /^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/
};
/**
* Block-Level Grammar
*/
const newline = /^(?:[ \t]*(?:\n|$))+/;
const blockCode = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
const fences = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/;
const hr = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
const heading = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/;
const bullet = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
const _tag = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
const _htmlInterrupt = edit(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", _tag).getRegex();
const lheadingCore = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
const lheading = edit(lheadingCore).replace(/bull/g, bullet).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g, "").replace(/html/g, _htmlInterrupt).getRegex();
const lheadingGfm = edit(lheadingCore).replace(/bull/g, bullet).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g, _htmlInterrupt).getRegex();
const _paragraph = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
const blockText = /^[^\n]+/;
const _blockLabel = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
const def = edit(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", _blockLabel).replace("title", /(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex();
const list = edit(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, bullet).getRegex();
const _comment = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
const html = edit("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", _comment).replace("tag", _tag).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
const createParagraph = (listInterrupt) => edit(_paragraph).replace("hr", hr).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", listInterrupt).replace("html", _htmlInterrupt).getRegex();
const paragraph = createParagraph(other.listInterruptsParagraph);
const blockquoteParagraph = createParagraph(/ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/);
const blockquoteLine = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
/**
* Normal Block Grammar
*/
const blockNormal = {
	blockquote: edit(/^(first)(?:next)*/).replace("first", edit(blockquoteLine).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", edit(blockquoteLine).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, blockquoteParagraph).getRegex(),
	code: blockCode,
	def,
	fences,
	heading,
	hr,
	html,
	lheading,
	list,
	newline,
	paragraph,
	table: noopTest,
	text: blockText
};
/**
* GFM Block Grammar
*/
const gfmTable = edit(gfmTableHeader + "(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", hr).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]").replace("html", _htmlInterrupt).getRegex();
const blockGfm = {
	...blockNormal,
	lheading: lheadingGfm,
	table: gfmTable,
	paragraph: edit(_paragraph).replace("hr", hr).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", other.tableHeader).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", other.listInterruptsParagraph).replace("html", _htmlInterrupt).getRegex()
};
/**
* Pedantic grammar (original John Gruber's loose markdown specification)
*/
const blockPedantic = {
	...blockNormal,
	html: edit("^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:\"[^\"]*\"|'[^']*'|\\s[^'\"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))").replace("comment", _comment).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),
	def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,
	heading: /^(#{1,6})(.*)(?:\n+|$)/,
	fences: noopTest,
	lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,
	paragraph: edit(_paragraph).replace("hr", hr).replace("heading", " *#{1,6} *[^\n]").replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").replace("lheading", lheading).getRegex()
};
/**
* Inline-Level Grammar
*/
const escape = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
const inlineCode = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
const br = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
const inlineText = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
const _punctuation = /[\p{P}\p{S}]/u;
const _punctuationOrSpace = /[\s\p{P}\p{S}]/u;
const _notPunctuationOrSpace = /[^\s\p{P}\p{S}]/u;
const punctuation = edit(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, _punctuationOrSpace).getRegex();
/**
* Opening punct/quotes excluded from pedantic LDelim nextChar so
* `aa**"A"**bb` / `aa**(A)**bb` can start strong (Pi + Ps + ASCII straight quotes).
*/
const _openQuote = /[\p{Pi}\p{Ps}"']/u;
const _punctuationGfmStrongEm = /(?!~)[\p{P}\p{S}]/u;
const _punctuationOrSpaceGfmStrongEm = /(?!~)[\s\p{P}\p{S}]/u;
const _notPunctuationOrSpaceGfmStrongEm = /(?:[^\s\p{P}\p{S}]|~)/u;
const blockSkip = edit(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", supportsLookbehind ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
const emStrongLDelimCore = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
const emStrongLDelim = edit(emStrongLDelimCore, "u").replace(/punct/g, _punctuation).getRegex();
const emStrongLDelimGfm = edit(emStrongLDelimCore, "u").replace(/punct/g, _punctuationGfmStrongEm).getRegex();
const emStrongLDelimPedantic = edit(/^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/, "u").replace(/openQuote/g, _openQuote).replace(/punct/g, _punctuation).getRegex();
const emStrongRDelimAstCore = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
const emStrongRDelimAst = edit(emStrongRDelimAstCore, "gu").replace(/notPunctSpace/g, _notPunctuationOrSpace).replace(/punctSpace/g, _punctuationOrSpace).replace(/punct/g, _punctuation).getRegex();
const emStrongRDelimAstGfm = edit(emStrongRDelimAstCore, "gu").replace(/notPunctSpace/g, _notPunctuationOrSpaceGfmStrongEm).replace(/punctSpace/g, _punctuationOrSpaceGfmStrongEm).replace(/punct/g, _punctuationGfmStrongEm).getRegex();
const emStrongRDelimAstPedantic = edit("^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)", "gu").replace(/notPunctSpace/g, _notPunctuationOrSpace).replace(/punctSpace/g, _punctuationOrSpace).replace(/punct/g, _punctuation).getRegex();
const emStrongRDelimUnd = edit("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, _notPunctuationOrSpace).replace(/punctSpace/g, _punctuationOrSpace).replace(/punct/g, _punctuation).getRegex();
const emStrongRDelimUndPedantic = edit("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)", "gu").replace(/notPunctSpace/g, _notPunctuationOrSpace).replace(/punctSpace/g, _punctuationOrSpace).replace(/punct/g, _punctuation).getRegex();
const delLDelim = edit(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, _punctuation).getRegex();
const delRDelim = edit("^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)", "gu").replace(/notPunctSpace/g, _notPunctuationOrSpace).replace(/punctSpace/g, _punctuationOrSpace).replace(/punct/g, _punctuation).getRegex();
const anyPunctuation = edit(/\\(punct)/, "gu").replace(/punct/g, _punctuation).getRegex();
const anyPunctuationOutsideCode = edit(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, _punctuation).getRegex();
const autolink = edit(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
const _inlineComment = edit(_comment).replace("(?:-->|$)", "-->").getRegex();
const tag = edit("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", _inlineComment).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
const _inlineLabelBrackets = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
const _inlineLabel = edit(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", _inlineLabelBrackets).getRegex();
const _bareHrefChar = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
const _bareHrefParens1 = edit(/\((?:char)*\)/).replace("char", _bareHrefChar).getRegex();
const _bareHrefParens2 = edit(/\((?:char|p1)*\)/).replace("char", _bareHrefChar).replace("p1", _bareHrefParens1).getRegex();
const _bareHrefParens3 = edit(/\((?:char|p2)*\)/).replace("char", _bareHrefChar).replace("p2", _bareHrefParens2).getRegex();
const _bareHref = edit(/(?!<)(?:char|p3)+/).replace("char", _bareHrefChar).replace("p3", _bareHrefParens3).getRegex();
const link = edit(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", _inlineLabel).replace("href", edit(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", _bareHref).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^)\\])*\)/).getRegex();
const reflink = edit(/^!?\[(label)\]\[(ref)\]/).replace("label", _inlineLabel).replace("ref", _blockLabel).getRegex();
const nolink = edit(/^!?\[(ref)\](?:\[\])?/).replace("ref", _blockLabel).getRegex();
const _boundedBlockLabel = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
const _boundedInlineLabel = edit(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", _inlineLabelBrackets).getRegex();
const reflinkSearch = edit("reflink|nolink(?!\\()", "g").replace("reflink", edit(/^!?\[(label)\]\[(ref)\]/).replace("label", _boundedInlineLabel).replace("ref", _boundedBlockLabel).getRegex()).replace("nolink", edit(/^!?\[(ref)\](?:\[\])?/).replace("ref", _boundedBlockLabel).getRegex()).getRegex();
const _caseInsensitiveProtocol = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
const _extendedEmailProtocol = edit(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, /[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex();
/**
* Normal Inline Grammar
*/
const inlineNormal = {
	_backpedal: noopTest,
	anyPunctuation,
	anyPunctuationOutsideCode,
	autolink,
	blockSkip,
	br,
	code: inlineCode,
	del: noopTest,
	delLDelim: noopTest,
	delRDelim: noopTest,
	emStrongLDelim,
	emStrongRDelimAst,
	emStrongRDelimUnd,
	escape,
	link,
	nolink,
	punctuation,
	reflink,
	reflinkSearch,
	tag,
	text: inlineText,
	url: noopTest
};
/**
* Pedantic Inline Grammar
*/
const inlinePedantic = {
	...inlineNormal,
	emStrongLDelim: emStrongLDelimPedantic,
	emStrongRDelimAst: emStrongRDelimAstPedantic,
	emStrongRDelimUnd: emStrongRDelimUndPedantic,
	link: edit(/^!?\[(label)\]\((.*?)\)/).replace("label", _inlineLabel).getRegex(),
	reflink: edit(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", _inlineLabel).getRegex()
};
/**
* GFM Inline Grammar
*/
const inlineGfm = {
	...inlineNormal,
	emStrongRDelimAst: emStrongRDelimAstGfm,
	emStrongLDelim: emStrongLDelimGfm,
	delLDelim,
	delRDelim,
	url: edit(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", _extendedEmailProtocol).replace("protocol", _caseInsensitiveProtocol).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(),
	_backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,
	del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/,
	text: edit(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocol", _caseInsensitiveProtocol).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", supportsLookbehind ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex()
};
/**
* GFM + Line Breaks Inline Grammar
*/
const inlineBreaks = {
	...inlineGfm,
	br: edit(br).replace("{2,}", "*").getRegex(),
	text: edit(inlineGfm.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex()
};
/**
* exports
*/
const block = {
	normal: blockNormal,
	gfm: blockGfm,
	pedantic: blockPedantic
};
const inline = {
	normal: inlineNormal,
	gfm: inlineGfm,
	breaks: inlineBreaks,
	pedantic: inlinePedantic
};
// src/helpers.ts
/**
* Helpers
*/
const escapeReplacements = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	"\"": "&quot;",
	"'": "&#39;"
};
const getEscapeReplacement = (ch) => escapeReplacements[ch];
function escapeHtmlEntities(html, encode) {
	if (encode) {
		if (other.escapeTest.test(html)) return html.replace(other.escapeReplace, getEscapeReplacement);
	} else if (other.escapeTestNoEncode.test(html)) return html.replace(other.escapeReplaceNoEncode, getEscapeReplacement);
	return html;
}
/**
* Numeric character references are recognized outside code and are equivalent to the
* character they name. Values that are zero, out of range, or a surrogate become the
* replacement character.
*/
function decodeNumericCharacterReferences(text) {
	if (!other.numericCharacterReference.test(text)) return text;
	return text.replace(other.numericCharacterReferenceOrAmpersand, (ref, dec, hex) => {
		if (dec === void 0 && hex === void 0) return "&amp;";
		const code = dec === void 0 ? Number.parseInt(hex, 16) : Number.parseInt(dec, 10);
		if (code === 0 || code > 1114111 || code >= 55296 && code <= 57343) return "�";
		return code === 38 ? "&amp;" : String.fromCodePoint(code);
	});
}
function cleanUrl(href) {
	try {
		href = encodeURI(href).replace(other.percentDecode, "%");
	} catch {
		return null;
	}
	return href;
}
function splitCells(tableRow, count) {
	const cells = tableRow.replace(other.findPipe, (match, offset, str) => {
		let escaped = false;
		let curr = offset;
		while (--curr >= 0 && str[curr] === "\\") escaped = !escaped;
		if (escaped) return "|";
		else return " |";
	}).split(other.splitPipe);
	let i = 0;
	if (!cells[0].trim()) cells.shift();
	if (cells.length > 0 && !cells.at(-1)?.trim()) cells.pop();
	if (count) {
		if (cells.length > count) cells.splice(count);
		else while (cells.length < count) cells.push("");
	}
	for (; i < cells.length; i++) cells[i] = cells[i].trim().replace(other.slashPipe, "|");
	return cells;
}
/**
* Remove trailing 'c's. Equivalent to str.replace(/c*$/, '').
* /c*$/ is vulnerable to REDOS.
*
* @param str
* @param c
* @param invert Remove suffix of non-c chars instead. Default falsey.
*/
function rtrim(str, c, invert) {
	const l = str.length;
	if (l === 0) return "";
	let suffLen = 0;
	while (suffLen < l) {
		const currChar = str.charAt(l - suffLen - 1);
		if (currChar === c && !invert) suffLen++;
		else if (currChar !== c && invert) suffLen++;
		else break;
	}
	return str.slice(0, l - suffLen);
}
function trimTrailingBlankLines(str) {
	const lines = str.split("\n");
	let end = lines.length - 1;
	while (end >= 0 && other.blankLine.test(lines[end])) end--;
	if (lines.length - end <= 2) return str;
	return lines.slice(0, end + 1).join("\n");
}
/**
* Normalizes a link label so definitions and references can be matched.
* CommonMark asks for a Unicode case fold, which `toLowerCase()` does not
* reach: `ẞ` lowercases to `ß` and so never meets `SS`. Round-tripping
* through upper case does, as in commonmark.js; the final `toLowerCase()`
* keeps the folded label lower case, the form `def.tag` has always used.
*/
function normalizeLabel(label, pedantic = false) {
	const spaces = pedantic ? other.multipleSpaceGlobal : other.multipleSpaceTabGlobal;
	return label.trim().replace(spaces, " ").toLowerCase().toUpperCase().toLowerCase();
}
function findClosingBracket(str, b) {
	if (str.indexOf(b[0]) === -1 && str.indexOf(b[1]) === -1) return -1;
	let level = 0;
	for (let i = 0; i < str.length; i++) if (str[i] === "\\") i++;
	else if (str[i] === b[0]) level++;
	else if (str[i] === b[1]) {
		level--;
		if (level < 0) return i;
	}
	if (level > 0) return -2;
	return -1;
}
/**
* Hint stacks for inline passes currently running. Keyed by the tokenizer
* instance so parses do not share frames. Nested `inlineTokens` calls push
* a frame. The entry is removed when the outermost pass ends, so
* `maskedSrc` is not retained once parsing returns (#4099).
*/
const emStrongDelCloserHintStacks = /* @__PURE__ */ new WeakMap();
/**
* Last indexes of `*` / `_` runs that can close emphasis or strong, and of
* a `~` run that can close strikethrough.
*
* A run can close only when it is not preceded by ASCII whitespace or the
* start of the string. The right-delim regexes accept a closer only in
* groups 1, 2, 5, and 6, and each of those requires that predecessor. When
* the opener's window has no such run, the regex scan cannot succeed.
* Finding one only means "keep looking": CommonMark rules 9–10 and mid-run
* openers are still applied in the loop (#4099).
*/
function scanLastPossibleEmStrongDelClosers(src) {
	const lastPossibleEmStrongCloserIndex = {
		"*": -1,
		_: -1
	};
	let lastPossibleDelCloserIndex = -1;
	const len = src.length;
	for (let i = 0; i < len; i++) {
		const ch = src[i];
		if (ch !== "*" && ch !== "_" && ch !== "~") continue;
		const prev = i === 0 ? "\n" : src[i - 1];
		let j = i + 1;
		while (j < len && src[j] === ch) j++;
		if (prev !== " " && prev !== "	" && prev !== "\n" && prev !== "\r" && prev !== "\f") {
			if (ch === "~") lastPossibleDelCloserIndex = i;
			else lastPossibleEmStrongCloserIndex[ch] = i;
		}
		i = j - 1;
	}
	return {
		maskedSrc: src,
		lastPossibleEmStrongCloserIndex,
		lastPossibleDelCloserIndex
	};
}
/**
* Scan `maskedSrc` once for the last `*` / `_` run that can close emphasis
* or strong and the last `~` run that can close strikethrough.
* `endEmStrongDelCloserScan` drops this frame when the inline pass ends.
*/
function beginEmStrongDelCloserScan(tokenizer, maskedSrc) {
	const frame = scanLastPossibleEmStrongDelClosers(maskedSrc);
	const stack = emStrongDelCloserHintStacks.get(tokenizer);
	if (stack) stack.push(frame);
	else emStrongDelCloserHintStacks.set(tokenizer, [frame]);
}
/**
* Drop the closer-hint frame for the inline pass that just finished.
* Removing the last frame drops the tokenizer's `maskedSrc` reference.
*/
function endEmStrongDelCloserScan(tokenizer) {
	const stack = emStrongDelCloserHintStacks.get(tokenizer);
	if (!stack) return;
	stack.pop();
	if (stack.length === 0) emStrongDelCloserHintStacks.delete(tokenizer);
}
/**
* Index in `maskedSrc` of the last `*` or `_` run that can close emphasis
* or strong. Uses the active inline-pass scan when `maskedSrc` is that
* pass's source; otherwise scans this string and discards the result.
*/
function cachedLastPossibleEmStrongCloserIndex(tokenizer, maskedSrc, delim) {
	const frame = emStrongDelCloserHintStacks.get(tokenizer)?.at(-1);
	if (frame && frame.maskedSrc === maskedSrc) return frame.lastPossibleEmStrongCloserIndex[delim];
	return scanLastPossibleEmStrongDelClosers(maskedSrc).lastPossibleEmStrongCloserIndex[delim];
}
/**
* Index in `maskedSrc` of the last `~` run that can close strikethrough.
* Uses the active inline-pass scan when `maskedSrc` is that pass's
* source; otherwise scans this string and discards the result.
*/
function cachedLastPossibleDelCloserIndex(tokenizer, maskedSrc) {
	const frame = emStrongDelCloserHintStacks.get(tokenizer)?.at(-1);
	if (frame && frame.maskedSrc === maskedSrc) return frame.lastPossibleDelCloserIndex;
	return scanLastPossibleEmStrongDelClosers(maskedSrc).lastPossibleDelCloserIndex;
}
function expandTabs(line, indent = 0) {
	let col = indent;
	let expanded = "";
	for (const char of line) if (char === "	") {
		const added = 4 - col % 4;
		expanded += " ".repeat(added);
		col += added;
	} else {
		expanded += char;
		col++;
	}
	return expanded;
}
/**
* Expands the tabs in block quote markers and the indentation after them to spaces, with tab
* stops measured from the start of the line. Inside fenced code the indentation is code content,
* so a tab there stays literal. Lines from the first list item on are returned as is, because
* the item's columns and the fences inside it are not tracked here.
*/
function expandBlockquoteTabs(lines) {
	let fence;
	let inListItem = false;
	return lines.map((line) => {
		if (inListItem) return line;
		const { depth, expanded, keptIndent, content } = splitBlockquoteLine(line, fence?.depth ?? 1e400);
		if (fence?.depth !== depth) fence = void 0;
		if (fence) {
			const close = other.blockquoteFenceClose.exec(content)?.[1];
			if (!close || close[0] !== fence.marker[0] || close.length < fence.marker.length) return keptIndent;
			fence = void 0;
			return expanded;
		}
		inListItem = other.blockquoteListItemStart.test(content);
		if (inListItem) return line;
		const open = other.blockquoteFenceOpen.exec(content)?.[1];
		if (open) fence = {
			marker: open,
			depth
		};
		return expanded;
	}).join("\n");
}
/**
* Reads the `>` markers at the start of a line. `expanded` has the tabs in them and in the
* content's first four columns of indentation expanded, `keptIndent` only the tab that the
* optional space after the last marker cuts into, and `content` is what follows the markers.
*/
function splitBlockquoteLine(line, maxDepth) {
	let i = 0;
	let col = 0;
	let depth = 0;
	let contentCol = 0;
	let prefix = "";
	while (depth < maxDepth) {
		let j = i;
		let markerCol = col;
		while (line[j] === " " || line[j] === "	") {
			markerCol += tabWidth(line[j], markerCol);
			j++;
		}
		if (line[j] !== ">" || markerCol - contentCol > 3) break;
		prefix += " ".repeat(markerCol - col) + ">";
		depth++;
		i = j + 1;
		col = markerCol + 1;
		contentCol = line[i] === " " || line[i] === "	" ? col + 1 : col;
	}
	if (depth === 0) return {
		depth,
		expanded: line,
		keptIndent: line,
		content: line
	};
	let indent = "";
	let keptIndent = "";
	while ((line[i] === " " || line[i] === "	") && col < contentCol + 4) {
		const added = tabWidth(line[i], col);
		indent += " ".repeat(added);
		keptIndent += col < contentCol && added > 1 ? " ".repeat(added) : line[i];
		col += added;
		i++;
	}
	const rest = line.slice(i);
	return {
		depth,
		expanded: prefix + indent + rest,
		keptIndent: prefix + keptIndent + rest,
		content: " ".repeat(Math.max(0, col - contentCol)) + rest
	};
}
function tabWidth(char, col) {
	return char === "	" ? 4 - col % 4 : 1;
}
// src/Tokenizer.ts
/**
* Remove the bracket escapes that the label match consumed, but leave code
* spans untouched: their content is literal, so a `\[` or `\]` inside a
* code span is not an escape.
*/
function unescapeLinkLabel(label, rules) {
	let result = "";
	for (let i = 0; i < label.length; i++) {
		if (label[i] === "`") {
			const code = rules.inline.code.exec(label.slice(i));
			if (code) {
				result += code[0];
				i += code[0].length - 1;
				continue;
			}
		}
		if (label[i] === "\\" && (label[i + 1] === "[" || label[i + 1] === "]")) {
			result += label[i + 1];
			i++;
			continue;
		}
		result += label[i];
	}
	return result;
}
function outputLink(cap, link, raw, lexer, rules) {
	const href = link.href;
	const title = link.title || null;
	const text = unescapeLinkLabel(cap[1], rules);
	const isImage = cap[0].charAt(0) === "!";
	const outerInLink = lexer.state.inLink;
	const outerLinkEmitted = lexer.state.linkEmitted;
	const outerInRawBlock = lexer.state.inRawBlock;
	lexer.state.inLink = true;
	lexer.state.linkEmitted = false;
	const tokens = lexer.inlineTokens(text);
	const textHasLink = lexer.state.linkEmitted;
	lexer.state.linkEmitted = outerLinkEmitted;
	lexer.state.inLink = outerInLink;
	if (!isImage) {
		if (textHasLink) {
			lexer.state.inRawBlock = outerInRawBlock;
			return;
		}
		lexer.state.linkEmitted = true;
	}
	return {
		type: isImage ? "image" : "link",
		raw,
		href,
		title,
		text,
		tokens
	};
}
function indentCodeCompensation(raw, text, rules, canExpandTabs) {
	const matchIndentToCode = raw.match(rules.other.indentCodeCompensation);
	if (matchIndentToCode === null) return text;
	const indent = matchIndentToCode[1].length;
	return text.split("\n").map((node) => {
		const matchIndentInNode = node.match(rules.other.beginningSpace);
		if (matchIndentInNode === null) return node;
		const [indentInNode] = matchIndentInNode;
		const tab = indentInNode.indexOf("	");
		if (tab !== -1 && tab < indent) {
			if (canExpandTabs) return " ".repeat(4 - indent) + node.slice(tab + 1);
			if (raw[indent] === "~") return node;
		}
		return node.slice(Math.min(indentInNode.length, indent));
	}).join("\n");
}
function isLabelEndInsideToken(src, label, labelStart, rules) {
	if (!label.includes("<")) return false;
	for (let i = 0; i < label.length; i++) {
		if (label[i] === "\\") {
			i++;
			continue;
		}
		if (label[i] === "`") {
			const code = rules.inline.code.exec(label.slice(i));
			if (code) {
				i += code[0].length - 1;
				continue;
			}
		}
		if (label[i] !== "<") continue;
		const tokenSrc = src.slice(labelStart + i);
		const token = rules.inline.tag.exec(tokenSrc) || rules.inline.autolink.exec(tokenSrc);
		if (!token) continue;
		if (token[0].length > label.length - i) return true;
		i += token[0].length - 1;
	}
	return false;
}
/**
* Tokenizer
*/
var _Tokenizer = class {
	options;
	rules;
	lexer;
	constructor(options) {
		this.options = options || _defaults;
	}
	space(src) {
		const cap = this.rules.block.newline.exec(src);
		if (cap && cap[0].length > 0) return {
			type: "space",
			raw: cap[0]
		};
	}
	code(src) {
		const cap = this.rules.block.code.exec(src);
		if (cap) {
			const raw = this.options.pedantic ? cap[0] : trimTrailingBlankLines(cap[0]);
			return {
				type: "code",
				raw,
				codeBlockStyle: "indented",
				text: raw.replace(this.rules.other.codeRemoveIndent, "")
			};
		}
	}
	fences(src) {
		const cap = this.rules.block.fences.exec(src);
		if (cap) {
			const raw = cap[0];
			let text = indentCodeCompensation(raw, cap[3] || "", this.rules, this.lexer.state.top && !this.lexer.state.inBlockquote);
			if (cap[3] !== void 0 && (text === "" || text.endsWith("\n"))) text += "\n";
			let lang = cap[2];
			if (lang) {
				let start = 0;
				let end = lang.length;
				while (start < end && (lang[start] === " " || lang[start] === "	")) start++;
				while (end > start && (lang[end - 1] === " " || lang[end - 1] === "	")) end--;
				lang = lang.slice(start, end).replace(this.rules.inline.anyPunctuation, "$1");
			}
			return {
				type: "code",
				raw,
				lang,
				text
			};
		}
	}
	heading(src) {
		const cap = this.rules.block.heading.exec(src);
		if (cap) {
			let text = cap[2].trim();
			if (this.rules.other.endingHash.test(text)) {
				const trimmed = rtrim(text, "#");
				if (this.options.pedantic) text = trimmed.trim();
				else if (!trimmed || this.rules.other.endingSpaceTabChar.test(trimmed)) text = trimmed.trim();
			}
			return {
				type: "heading",
				raw: rtrim(cap[0], "\n"),
				depth: cap[1].length,
				text,
				tokens: this.lexer.inline(text)
			};
		}
	}
	hr(src) {
		const cap = this.rules.block.hr.exec(src);
		if (cap) return {
			type: "hr",
			raw: rtrim(cap[0], "\n")
		};
	}
	blockquote(src) {
		const cap = this.rules.block.blockquote.exec(src);
		if (cap) {
			let lines = rtrim(cap[0], "\n").split("\n");
			let raw = "";
			let text = "";
			const tokens = [];
			while (lines.length > 0) {
				let inBlockquote = false;
				const currentLines = [];
				let i = 0;
				for (; i < lines.length; i++) if (this.rules.other.blockquoteStart.test(lines[i])) {
					currentLines.push(lines[i]);
					inBlockquote = true;
				} else if (!inBlockquote) currentLines.push(lines[i]);
				else break;
				lines = lines.slice(i);
				const currentRaw = currentLines.join("\n");
				const currentText = (this.lexer.state.top && !this.lexer.state.inBlockquote && currentRaw.includes("	") ? expandBlockquoteTabs(currentLines) : currentRaw).replace(this.rules.other.blockquoteMarkerWhitespace, (_, marker, whitespace) => {
					if (whitespace.startsWith(" ")) return marker + " " + whitespace.slice(1);
					return marker + expandTabs(whitespace, marker.length);
				}).replace(this.rules.other.blockquoteSetextReplace, "\n    $1").replace(this.rules.other.blockquoteSetextReplace2, "");
				raw = raw ? `${raw}\n${currentRaw}` : currentRaw;
				text = text ? `${text}\n${currentText}` : currentText;
				const top = this.lexer.state.top;
				const outerInBlockquote = this.lexer.state.inBlockquote;
				const outerLastToken = this.lexer.state.lastToken;
				this.lexer.state.top = true;
				this.lexer.state.inBlockquote = true;
				this.lexer.blockTokens(currentText, tokens, true);
				this.lexer.state.top = top;
				this.lexer.state.inBlockquote = outerInBlockquote;
				if (lines.length === 0) break;
				const lastToken = tokens.at(-1);
				if (lastToken?.type === "code" || lastToken?.type === "heading" || lastToken?.type === "hr" || lastToken?.type === "html" || lastToken?.type === "table") break;
				else if (lastToken?.type === "blockquote") {
					const oldToken = lastToken;
					const continuation = lines.join("\n");
					const newText = oldToken.raw + "\n" + continuation.replace(this.rules.other.blockquoteSetextReplace2, "");
					this.lexer.state.inBlockquote = true;
					this.lexer.state.lastToken = tokens.at(-2);
					const newToken = this.blockquote(newText);
					this.lexer.state.inBlockquote = outerInBlockquote;
					this.lexer.state.lastToken = outerLastToken;
					tokens[tokens.length - 1] = newToken;
					const leftover = newText.substring(newToken.raw.length).replace(/^\n/, "");
					const leftoverCount = leftover ? leftover.split("\n").length : 0;
					const consumed = leftoverCount ? lines.slice(0, -leftoverCount) : lines;
					if (consumed.length > 0) raw = `${raw}\n${consumed.join("\n")}`;
					text = text.substring(0, text.length - oldToken.text.length) + newToken.text;
					lines = lines.slice(consumed.length);
					if (lines.length > 0 && this.rules.other.blockquoteStart.test(lines[0])) continue;
					break;
				} else if (lastToken?.type === "list") {
					const oldToken = lastToken;
					const newText = oldToken.raw + "\n" + lines.join("\n");
					this.lexer.state.inBlockquote = true;
					this.lexer.state.lastToken = tokens.at(-2);
					const newToken = this.list(newText);
					this.lexer.state.top = top;
					this.lexer.state.inBlockquote = outerInBlockquote;
					this.lexer.state.lastToken = outerLastToken;
					tokens[tokens.length - 1] = newToken;
					const consumedCount = newToken.raw.length > oldToken.raw.length ? newText.slice(oldToken.raw.length + 1, newToken.raw.length).split("\n").length : 0;
					if (consumedCount > 0) {
						const consumed = lines.slice(0, consumedCount).join("\n");
						raw = `${raw}\n${consumed}`;
						text = `${text}\n${consumed}`;
					}
					lines = lines.slice(consumedCount);
					if (lines.length > 0 && !this.rules.other.blockquoteStart.test(lines[0])) break;
					continue;
				}
			}
			return {
				type: "blockquote",
				raw,
				tokens,
				text
			};
		}
	}
	list(src) {
		let cap = this.rules.block.list.exec(src);
		if (cap) {
			if (!this.options.pedantic && this.lexer.state.lastToken?.type === "text" && !this.rules.other.listInterruptsParagraph.test(src)) return;
			const listSrc = src;
			const taken = () => listSrc.length - src.length;
			let bull = cap[1].trim();
			const isordered = bull.length > 1;
			const list = {
				type: "list",
				raw: "",
				ordered: isordered,
				start: isordered ? +bull.slice(0, -1) : "",
				loose: false,
				items: []
			};
			bull = isordered ? `\\d{1,9}\\${bull.slice(-1)}` : `\\${bull}`;
			if (this.options.pedantic) bull = isordered ? bull : "[*+-]";
			const itemRegex = this.rules.other.listItemRegex(bull);
			let endsWithBlankLine = false;
			while (src) {
				let endEarly = false;
				let itemContents = "";
				if (!(cap = itemRegex.exec(src))) break;
				if (this.rules.block.hr.test(src)) break;
				const itemStart = taken();
				src = src.substring(cap[0].length);
				const firstLine = cap[2].split("\n", 1)[0];
				const bulletIndent = cap[1].length;
				let line = this.options.pedantic ? expandTabs(firstLine, bulletIndent) : firstLine.replace(this.rules.other.leadingSpaceTab, (whitespace) => expandTabs(whitespace, bulletIndent));
				let nextLine = src.split("\n", 1)[0];
				let blankLine = !line.trim();
				let indent = 0;
				if (this.options.pedantic) {
					indent = 2;
					itemContents = line.trimStart();
				} else if (blankLine) indent = bulletIndent + 1;
				else {
					indent = line.search(this.rules.other.nonSpaceChar);
					indent = indent > 4 ? 1 : indent;
					itemContents = line.slice(indent);
					line = itemContents;
					indent += bulletIndent;
				}
				if (blankLine && this.rules.other.blankLine.test(nextLine)) {
					src = src.substring(nextLine.length + 1);
					endEarly = true;
				}
				if (!endEarly) {
					const nextBulletRegex = this.rules.other.nextBulletRegex(indent);
					const hrRegex = this.rules.other.hrRegex(indent);
					const fencesBeginRegex = this.rules.other.fencesBeginRegex(indent);
					const headingBeginRegex = this.options.pedantic ? this.rules.other.pedanticHeadingBeginRegex(indent) : this.rules.other.headingBeginRegex(indent);
					const htmlBeginRegex = this.rules.other.htmlBeginRegex(indent);
					const blockquoteBeginRegex = this.rules.other.blockquoteBeginRegex(indent);
					let lineIsLazy = false;
					while (src) {
						const rawLine = src.split("\n", 1)[0];
						let nextLineWithoutTabs;
						nextLine = rawLine;
						if (this.options.pedantic) {
							nextLine = nextLine.replace(this.rules.other.listReplaceNesting, "  ");
							nextLineWithoutTabs = nextLine;
						} else nextLineWithoutTabs = nextLine.replace(this.rules.other.leadingSpaceTab, (whitespace) => expandTabs(whitespace));
						if (fencesBeginRegex.test(nextLine)) break;
						if (headingBeginRegex.test(nextLine)) break;
						if (htmlBeginRegex.test(nextLine)) break;
						if (blockquoteBeginRegex.test(nextLine)) break;
						if (nextBulletRegex.test(nextLine)) break;
						if (hrRegex.test(nextLine)) break;
						if (nextLineWithoutTabs.search(this.rules.other.nonSpaceChar) >= indent || !nextLine.trim()) {
							itemContents += "\n" + nextLineWithoutTabs.slice(indent);
							lineIsLazy = false;
						} else {
							if (blankLine) break;
							let lastBlock = line;
							if (!this.options.pedantic && !itemContents.includes("\n") && !line.includes("	")) {
								let marker;
								while (!hrRegex.test(lastBlock) && (marker = this.rules.other.nestedBlockMarker.exec(lastBlock))) lastBlock = lastBlock.slice(marker[0].length);
								if (!lastBlock.trim()) break;
							}
							if (lastBlock.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4) break;
							if (fencesBeginRegex.test(lastBlock)) break;
							if (headingBeginRegex.test(lastBlock)) break;
							if (htmlBeginRegex.test(lastBlock)) break;
							if (hrRegex.test(lastBlock)) break;
							if (!this.options.pedantic && !lineIsLazy) {
								const lastBlockLine = line.replace(this.rules.other.nestedContainerMarkers, "");
								if (this.rules.block.fences.test(lastBlockLine) || this.rules.block.heading.test(lastBlockLine) || this.rules.block.hr.test(lastBlockLine)) break;
							}
							let continuation = !this.options.pedantic && /^ {0,3}(?:=+|-+) *$/.test(nextLine) && this.rules.block.lheading.test(`${line}\n${nextLine}`) ? `    ${nextLineWithoutTabs.replace(/^ {0,3}/, "")}` : nextLine;
							const nestedItem = !this.options.pedantic && !lineIsLazy && nextLineWithoutTabs.startsWith("    ") ? this.rules.block.list.exec(line) : null;
							if (nestedItem?.[2]) {
								const markerWidth = nestedItem[1].length;
								const content = nestedItem[2].replace(this.rules.other.leadingSpaceTab, (whitespace) => expandTabs(whitespace, markerWidth));
								const padding = content.search(this.rules.other.nonSpaceChar);
								if (padding > 0 && padding <= 4 && !this.rules.other.nestedBlockMarker.test(content.slice(padding)) && nextLineWithoutTabs.search(this.rules.other.nonSpaceChar) >= markerWidth + padding && this.rules.other.listInterruptsParagraph.test(nextLineWithoutTabs.slice(markerWidth + padding))) continuation = `    ${nextLineWithoutTabs}`;
							}
							itemContents += "\n" + continuation;
							lineIsLazy = true;
						}
						blankLine = !nextLine.trim();
						src = src.substring(rawLine.length + 1);
						line = nextLineWithoutTabs.slice(indent);
					}
				}
				const raw = listSrc.slice(itemStart, taken());
				if (!list.loose) {
					if (endsWithBlankLine) list.loose = true;
					else if (this.rules.other.doubleBlankLine.test(raw)) endsWithBlankLine = true;
				}
				list.items.push({
					type: "list_item",
					raw,
					task: !!this.options.gfm && this.rules.other.listIsTask.test(itemContents),
					loose: false,
					text: itemContents,
					tokens: []
				});
			}
			const lastItem = list.items.at(-1);
			if (lastItem) {
				lastItem.raw = lastItem.raw.trimEnd();
				lastItem.text = lastItem.text.trimEnd();
			} else return;
			list.raw = listSrc.slice(0, taken()).trimEnd();
			const queueStarts = [];
			const top = this.lexer.state.top;
			for (const item of list.items) {
				this.lexer.state.top = false;
				queueStarts.push(this.lexer.inlineQueue.length);
				item.tokens = this.lexer.blockTokens(item.text, []);
				if (!list.loose) {
					const spacers = item.tokens.filter((t) => t.type === "space");
					list.loose = spacers.length > 0 && spacers.some((t) => this.rules.other.anyLine.test(t.raw));
				}
			}
			this.lexer.state.top = top;
			for (let i = 0; i < list.items.length; i++) {
				const item = list.items[i];
				const itemToken = item.tokens[0];
				if (item.task && (itemToken?.type === "text" || itemToken?.type === "paragraph")) {
					item.text = item.text.replace(this.rules.other.listReplaceTask, "");
					itemToken.raw = itemToken.raw.replace(this.rules.other.listReplaceTask, "");
					itemToken.text = itemToken.text.replace(this.rules.other.listReplaceTask, "");
					const inlineQueue = this.lexer.inlineQueue;
					for (let j = queueStarts[i]; j < inlineQueue.length; j++) if (inlineQueue[j].tokens === itemToken.tokens) {
						inlineQueue[j].src = inlineQueue[j].src.replace(this.rules.other.listReplaceTask, "");
						break;
					}
					const taskRaw = this.rules.other.listTaskCheckbox.exec(item.raw);
					if (taskRaw) {
						const checkboxToken = {
							type: "checkbox",
							raw: taskRaw[0] + " ",
							checked: taskRaw[0] !== "[ ]"
						};
						item.checked = checkboxToken.checked;
						if (list.loose) {
							if (item.tokens[0] && ["paragraph", "text"].includes(item.tokens[0].type) && "tokens" in item.tokens[0] && item.tokens[0].tokens) {
								item.tokens[0].raw = checkboxToken.raw + item.tokens[0].raw;
								item.tokens[0].text = checkboxToken.raw + item.tokens[0].text;
								item.tokens[0].tokens.unshift(checkboxToken);
							} else item.tokens.unshift({
								type: "paragraph",
								raw: checkboxToken.raw,
								text: checkboxToken.raw,
								tokens: [checkboxToken]
							});
						} else item.tokens.unshift(checkboxToken);
					}
				} else if (item.task) item.task = false;
			}
			if (list.loose) for (const item of list.items) {
				item.loose = true;
				for (const token of item.tokens) if (token.type === "text") token.type = "paragraph";
			}
			return list;
		}
	}
	html(src) {
		const cap = this.rules.block.html.exec(src);
		if (cap) {
			if (this.lexer.state.lastToken?.type === "paragraph" && !this.rules.other.htmlBeginRegex(4).test(src)) return;
			const raw = trimTrailingBlankLines(cap[0]);
			return {
				type: "html",
				block: true,
				raw,
				pre: cap[1] === "pre" || cap[1] === "script" || cap[1] === "style",
				text: raw
			};
		}
	}
	def(src) {
		const cap = this.rules.block.def.exec(src);
		if (cap) {
			if (!this.rules.other.startAngleBracket.test(cap[2]) && findClosingBracket(cap[2], "()") !== -1) return;
			const tag = normalizeLabel(cap[1], this.options.pedantic);
			const href = cap[2] ? cap[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "";
			const title = cap[3] ? cap[3].substring(1, cap[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : cap[3];
			return {
				type: "def",
				tag,
				raw: rtrim(cap[0], "\n"),
				href,
				title
			};
		}
	}
	table(src) {
		let headers;
		let aligns;
		if (this.options.gfm && !this.options.pedantic) {
			const header = this.rules.other.tableHeader.exec(src);
			if (!header || !this.rules.other.tableDelimiter.test(header[2])) return;
			headers = splitCells(header[1]);
			aligns = header[2].replace(this.rules.other.tableAlignChars, "").split("|");
			if (headers.length !== aligns.length) return;
		}
		const cap = this.rules.block.table.exec(src);
		if (!cap) return;
		if (!this.rules.other.tableDelimiter.test(cap[2])) return;
		headers ??= splitCells(cap[1]);
		aligns ??= cap[2].replace(this.rules.other.tableAlignChars, "").split("|");
		const rows = cap[3]?.trim() ? cap[3].replace(this.rules.other.tableRowBlankLine, "").split("\n") : [];
		const item = {
			type: "table",
			raw: rtrim(cap[0], "\n"),
			header: [],
			align: [],
			rows: []
		};
		if (headers.length !== aligns.length) return;
		for (const align of aligns) if (this.rules.other.tableAlignRight.test(align)) item.align.push("right");
		else if (this.rules.other.tableAlignCenter.test(align)) item.align.push("center");
		else if (this.rules.other.tableAlignLeft.test(align)) item.align.push("left");
		else item.align.push(null);
		for (let i = 0; i < headers.length; i++) item.header.push({
			text: headers[i],
			tokens: this.lexer.inline(headers[i]),
			header: true,
			align: item.align[i]
		});
		for (const row of rows) item.rows.push(splitCells(row, item.header.length).map((cell, i) => {
			return {
				text: cell,
				tokens: this.lexer.inline(cell),
				header: false,
				align: item.align[i]
			};
		}));
		return item;
	}
	lheading(src) {
		const cap = this.rules.block.lheading.exec(src);
		if (cap) {
			const text = cap[1].trim();
			return {
				type: "heading",
				raw: rtrim(cap[0], "\n"),
				depth: cap[2].charAt(0) === "=" ? 1 : 2,
				text,
				tokens: this.lexer.inline(text)
			};
		}
	}
	paragraph(src) {
		const cap = this.rules.block.paragraph.exec(src);
		if (cap) {
			const text = cap[1].charAt(cap[1].length - 1) === "\n" ? cap[1].slice(0, -1) : cap[1];
			return {
				type: "paragraph",
				raw: cap[0],
				text,
				tokens: this.lexer.inline(text)
			};
		}
	}
	text(src) {
		const cap = this.rules.block.text.exec(src);
		if (cap) {
			let raw = cap[0];
			let text = cap[0];
			const continuation = this.rules.other.textIndentedContinuation.exec(src.slice(raw.length));
			if (continuation) {
				raw += continuation[0];
				text += continuation[0].replace(this.rules.other.codeRemoveIndent, "");
			}
			return {
				type: "text",
				raw,
				text,
				tokens: this.lexer.inline(text)
			};
		}
	}
	escape(src) {
		if (src.charCodeAt(0) !== 92) return;
		const cap = this.rules.inline.escape.exec(src);
		if (cap) return {
			type: "escape",
			raw: cap[0],
			text: cap[1]
		};
	}
	tag(src) {
		if (src.charCodeAt(0) !== 60) return;
		const cap = this.rules.inline.tag.exec(src);
		if (cap) {
			if (!this.lexer.state.inLink && this.rules.other.startATag.test(cap[0])) this.lexer.state.inLink = true;
			else if (this.lexer.state.inLink && this.rules.other.endATag.test(cap[0])) this.lexer.state.inLink = false;
			if (!this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(cap[0])) this.lexer.state.inRawBlock = true;
			else if (this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(cap[0])) this.lexer.state.inRawBlock = false;
			return {
				type: "html",
				raw: cap[0],
				inLink: this.lexer.state.inLink,
				inRawBlock: this.lexer.state.inRawBlock,
				block: false,
				text: cap[0]
			};
		}
	}
	link(src) {
		if (this.lexer.state.linkParenPossible === false) return;
		const first = src.charCodeAt(0);
		if (first !== 91 && first !== 33) return;
		const cap = this.rules.inline.link.exec(src);
		if (cap) {
			const labelStart = cap[0].charAt(0) === "!" ? 2 : 1;
			if (!this.options.pedantic && isLabelEndInsideToken(src, cap[1], labelStart, this.rules)) return;
			const trimmedUrl = cap[2].trim();
			if (!this.options.pedantic && this.rules.other.startAngleBracket.test(trimmedUrl)) {
				if (!this.rules.other.endAngleBracket.test(trimmedUrl)) return;
				const rtrimSlash = rtrim(trimmedUrl.slice(0, -1), "\\");
				if ((trimmedUrl.length - rtrimSlash.length) % 2 === 0) return;
			} else {
				const lastParenIndex = findClosingBracket(cap[2], "()");
				if (lastParenIndex === -2) return;
				if (lastParenIndex > -1) {
					const linkLen = (cap[0].indexOf("!") === 0 ? 5 : 4) + cap[1].length + lastParenIndex;
					cap[2] = cap[2].substring(0, lastParenIndex);
					cap[0] = cap[0].substring(0, linkLen).trim();
					cap[3] = "";
				}
			}
			const unescaped = rtrim(cap[0].slice(0, -1), "\\");
			if ((cap[0].length - unescaped.length) % 2 === 0) return;
			let href = cap[2];
			let title = "";
			if (this.options.pedantic) {
				const link = this.rules.other.pedanticHrefTitle.exec(href);
				if (link) {
					href = link[1];
					title = link[3];
				}
			} else title = cap[3] ? cap[3].slice(1, -1) : "";
			if (this.options.pedantic) href = href.trim();
			if (this.rules.other.startAngleBracket.test(href)) {
				if (this.options.pedantic && !this.rules.other.endAngleBracket.test(trimmedUrl)) href = href.slice(1);
				else href = href.slice(1, -1);
			}
			return outputLink(cap, {
				href: href ? href.replace(this.rules.inline.anyPunctuation, "$1") : href,
				title: title ? title.replace(this.rules.inline.anyPunctuation, "$1") : title
			}, cap[0], this.lexer, this.rules);
		}
	}
	reflink(src, links) {
		const first = src.charCodeAt(0);
		if (first !== 91 && first !== 33) return;
		let cap;
		if ((cap = this.rules.inline.reflink.exec(src)) || (cap = this.rules.inline.nolink.exec(src))) {
			const labelStart = cap[0].charAt(0) === "!" ? 2 : 1;
			if (!this.options.pedantic && isLabelEndInsideToken(src, cap[1], labelStart, this.rules)) return;
			const link = links[normalizeLabel(cap[2] || cap[1], this.options.pedantic)];
			if (!link) {
				const text = cap[0].charAt(0);
				return {
					type: "text",
					raw: text,
					text
				};
			}
			return outputLink(cap, link, cap[0], this.lexer, this.rules);
		}
	}
	emStrong(src, maskedSrc, prevChar = "") {
		let match = this.rules.inline.emStrongLDelim.exec(src);
		if (!match) return;
		if (!match[1] && !match[2] && !match[3] && !match[4]) return;
		const delimChar = match[0][0];
		const midRun = prevChar === delimChar;
		const srcStart = maskedSrc.length - src.length;
		let runStart = srcStart;
		while (!this.options.pedantic && runStart > 0 && maskedSrc[runStart - 1] === delimChar) runStart--;
		const runPrevChar = [...maskedSrc.slice(Math.max(0, runStart - 2), runStart)].at(-1) ?? "";
		const runPrevPunct = runPrevChar === "*" || runPrevChar === "_" || !!this.rules.inline.punctuation.exec(runPrevChar);
		if (runStart < srcStart) prevChar = runPrevChar;
		const prevPunct = runStart < srcStart ? runPrevPunct : prevChar === "*" || prevChar === "_" || !!this.rules.inline.punctuation.exec(prevChar);
		if (match[4] && prevChar.match(this.rules.other.unicodeAlphaNumeric)) return;
		const nextChar = match[1] || match[3] || "";
		if (!nextChar || !prevChar || prevPunct) {
			const lLength = [...match[0]].length - 1;
			let rDelim, rLength, delimTotal = lLength, midDelimTotal = 0;
			const runLength = srcStart - runStart + lLength;
			const openerCanClose = !this.options.pedantic && !!runPrevChar.trim() && (!!nextChar || delimChar === "*" && !runPrevPunct);
			if (delimChar !== "*" && delimChar !== "_") return;
			const endReg = delimChar === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd;
			const lastPossibleEmStrongCloserIndex = cachedLastPossibleEmStrongCloserIndex(this, maskedSrc, delimChar);
			const emStrongCloserWindowStart = maskedSrc.length - src.length + lLength;
			if (lastPossibleEmStrongCloserIndex < emStrongCloserWindowStart) return;
			maskedSrc = maskedSrc.slice(-1 * src.length + lLength);
			const lastPossibleEmStrongCloserIndexInWindow = lastPossibleEmStrongCloserIndex - emStrongCloserWindowStart;
			endReg.lastIndex = 0;
			while ((match = endReg.exec(maskedSrc)) !== null) {
				if (match.index > lastPossibleEmStrongCloserIndexInWindow) break;
				rDelim = match[1] || match[2] || match[3] || match[4] || match[5] || match[6];
				if (!rDelim) continue;
				rLength = [...rDelim].length;
				const closesRun = rLength > delimTotal - lLength;
				if (match[3] || match[4]) {
					delimTotal += rLength;
					continue;
				} else if (match[5] || match[6] || openerCanClose && closesRun) {
					if (runLength % 3 && !((runLength + rLength) % 3)) {
						if (midRun && (match[5] || match[6])) break;
						midDelimTotal += rLength;
						continue;
					}
				}
				delimTotal -= rLength;
				if (delimTotal > 0) continue;
				rLength = Math.min(rLength, rLength + delimTotal + midDelimTotal);
				const lastCharLength = [...match[0]][0].length;
				const raw = src.slice(0, lLength + match.index + lastCharLength + rLength);
				if (Math.min(lLength, rLength) % 2) {
					const text = raw.slice(1, -1);
					return {
						type: "em",
						raw,
						text,
						tokens: this.lexer.inlineTokens(text)
					};
				}
				const text = raw.slice(2, -2);
				return {
					type: "strong",
					raw,
					text,
					tokens: this.lexer.inlineTokens(text)
				};
			}
		}
	}
	codespan(src) {
		if (src.charCodeAt(0) !== 96) return;
		const cap = this.rules.inline.code.exec(src);
		if (cap) {
			let text = cap[2].replace(this.rules.other.newLineCharGlobal, " ");
			const hasNonSpaceChars = this.rules.other.nonSpaceChar.test(text);
			const hasSpaceCharsOnBothEnds = this.rules.other.startingSpaceChar.test(text) && this.rules.other.endingSpaceChar.test(text);
			if (hasNonSpaceChars && hasSpaceCharsOnBothEnds) text = text.substring(1, text.length - 1);
			return {
				type: "codespan",
				raw: cap[0],
				text
			};
		}
	}
	br(src) {
		const first = src.charCodeAt(0);
		if (first !== 32 && first !== 92 && first !== 10) return;
		const cap = this.rules.inline.br.exec(src);
		if (cap) return {
			type: "br",
			raw: cap[0]
		};
	}
	del(src, maskedSrc, prevChar = "") {
		if (src.charCodeAt(0) !== 126) return;
		let match = this.rules.inline.delLDelim.exec(src);
		if (!match) return;
		if (!(match[1] || "") || !prevChar || this.rules.inline.punctuation.exec(prevChar)) {
			const lLength = [...match[0]].length - 1;
			let rDelim, rLength, delimTotal = lLength;
			const endReg = this.rules.inline.delRDelim;
			const lastPossibleDelCloserIndex = cachedLastPossibleDelCloserIndex(this, maskedSrc);
			const delCloserWindowStart = maskedSrc.length - src.length + lLength;
			if (lastPossibleDelCloserIndex < delCloserWindowStart) return;
			maskedSrc = maskedSrc.slice(-1 * src.length + lLength);
			const lastPossibleDelCloserIndexInWindow = lastPossibleDelCloserIndex - delCloserWindowStart;
			endReg.lastIndex = 0;
			while ((match = endReg.exec(maskedSrc)) !== null) {
				if (match.index > lastPossibleDelCloserIndexInWindow) break;
				rDelim = match[1] || match[2] || match[3] || match[4] || match[5] || match[6];
				if (!rDelim) continue;
				rLength = [...rDelim].length;
				if (rLength !== lLength) continue;
				if (match[3] || match[4]) {
					delimTotal += rLength;
					continue;
				}
				delimTotal -= rLength;
				if (delimTotal > 0) continue;
				rLength = Math.min(rLength, rLength + delimTotal);
				const lastCharLength = [...match[0]][0].length;
				const raw = src.slice(0, lLength + match.index + lastCharLength + rLength);
				const text = raw.slice(lLength, -lLength);
				return {
					type: "del",
					raw,
					text,
					tokens: this.lexer.inlineTokens(text)
				};
			}
		}
	}
	autolink(src) {
		if (src.charCodeAt(0) !== 60) return;
		const cap = this.rules.inline.autolink.exec(src);
		if (cap) {
			let text, href;
			if (cap[2] === "@") {
				text = cap[1];
				href = "mailto:" + text;
			} else {
				text = cap[1];
				href = text;
			}
			return {
				type: "link",
				raw: cap[0],
				text,
				href,
				autolink: true,
				tokens: [{
					type: "text",
					raw: text,
					text
				}]
			};
		}
	}
	url(src) {
		let cap;
		if (cap = this.rules.inline.url.exec(src)) {
			let text, href;
			if (cap[2] === "@") {
				text = cap[0];
				href = "mailto:" + text;
			} else {
				let prevCapZero;
				do {
					prevCapZero = cap[0];
					cap[0] = this.rules.inline._backpedal.exec(cap[0])?.[0] ?? "";
				} while (prevCapZero !== cap[0]);
				text = cap[0];
				if (cap[1] === "www.") href = "http://" + cap[0];
				else href = cap[0];
			}
			return {
				type: "link",
				raw: cap[0],
				text,
				href,
				autolink: true,
				tokens: [{
					type: "text",
					raw: text,
					text
				}]
			};
		}
	}
	inlineText(src) {
		const cap = this.rules.inline.text.exec(src);
		if (cap) {
			const escaped = this.lexer.state.inRawBlock;
			return {
				type: "text",
				raw: cap[0],
				text: escaped ? cap[0] : decodeNumericCharacterReferences(cap[0]),
				escaped
			};
		}
	}
};
// src/Lexer.ts
/**
* Block Lexer
*/
var _Lexer = class _Lexer {
	tokens;
	options;
	state;
	inlineQueue;
	tokenizer;
	constructor(options) {
		this.tokens = [];
		this.tokens.links = Object.create(null);
		this.options = options || _defaults;
		this.options.tokenizer = this.options.tokenizer || new _Tokenizer();
		this.tokenizer = this.options.tokenizer;
		this.tokenizer.options = this.options;
		this.tokenizer.lexer = this;
		this.inlineQueue = [];
		this.state = {
			inLink: false,
			inRawBlock: false,
			linkEmitted: false,
			linkParenPossible: true,
			top: true,
			inBlockquote: false
		};
		const rules = {
			other,
			block: block.normal,
			inline: inline.normal
		};
		if (this.options.pedantic) {
			rules.block = block.pedantic;
			rules.inline = inline.pedantic;
		} else if (this.options.gfm) {
			rules.block = block.gfm;
			if (this.options.breaks) rules.inline = inline.breaks;
			else rules.inline = inline.gfm;
		}
		this.tokenizer.rules = rules;
	}
	/**
	* Expose Rules
	*/
	static get rules() {
		return {
			block,
			inline
		};
	}
	/**
	* Static Lex Method
	*/
	static lex(src, options) {
		return new _Lexer(options).lex(src);
	}
	/**
	* Static Lex Inline Method
	*/
	static lexInline(src, options) {
		const lexer = new _Lexer(options);
		if (src.includes("\r")) src = src.replace(other.carriageReturn, "\n");
		return lexer.inlineTokens(src);
	}
	/**
	* Preprocessing
	*/
	lex(src) {
		src = src.replace(other.carriageReturn, "\n");
		this.blockTokens(src, this.tokens);
		for (let i = 0; i < this.inlineQueue.length; i++) {
			const next = this.inlineQueue[i];
			this.state.inRawBlock = false;
			this.inlineTokens(next.src, next.tokens);
		}
		this.inlineQueue = [];
		return this.tokens;
	}
	blockTokens(src, tokens = [], lastParagraphClipped = false) {
		this.tokenizer.lexer = this;
		const outerLastToken = this.state.lastToken;
		if (this.options.pedantic) src = src.replace(other.tabCharGlobal, "    ").replace(other.spaceLine, "");
		let srcLength = 1e400;
		let lastParagraph;
		const mergeAdjacentParagraphs = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === _Tokenizer.prototype.paragraph;
		while (src) {
			if (src.length < srcLength) srcLength = src.length;
			else {
				this.infiniteLoopError(src.charCodeAt(0));
				break;
			}
			this.state.lastToken = tokens.at(-1);
			let token;
			if (this.options.extensions?.block?.some((extTokenizer) => {
				if (token = extTokenizer.call({ lexer: this }, src, tokens)) {
					src = src.substring(token.raw.length);
					tokens.push(token);
					return true;
				}
				return false;
			})) continue;
			if (token = this.tokenizer.space(src)) {
				src = src.substring(token.raw.length);
				const lastToken = tokens.at(-1);
				if (token.raw.length === 1 && lastToken !== void 0) lastToken.raw += "\n";
				else tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.code(src)) {
				src = src.substring(token.raw.length);
				const lastToken = tokens.at(-1);
				if (lastToken?.type === "paragraph" || lastToken?.type === "text") {
					lastToken.raw += (lastToken.raw.endsWith("\n") ? "" : "\n") + token.raw;
					lastToken.text += "\n" + token.text;
					this.inlineQueue.at(-1).src = lastToken.text;
				} else tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.fences(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.heading(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.hr(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.blockquote(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.list(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.html(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.def(src)) {
				src = src.substring(token.raw.length);
				const lastToken = tokens.at(-1);
				if (lastToken?.type === "paragraph" || lastToken?.type === "text") {
					lastToken.raw += (lastToken.raw.endsWith("\n") ? "" : "\n") + token.raw;
					lastToken.text += "\n" + token.raw;
					this.inlineQueue.at(-1).src = lastToken.text;
				} else {
					if (!this.tokens.links[token.tag]) this.tokens.links[token.tag] = {
						href: token.href,
						title: token.title
					};
					tokens.push(token);
				}
				continue;
			}
			if (token = this.tokenizer.table(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.lheading(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			let cutSrc = src;
			if (this.options.extensions?.startBlock) {
				let startIndex = 1e400;
				const tempSrc = src.slice(1);
				let tempStart;
				this.options.extensions.startBlock.forEach((getStartIndex) => {
					tempStart = getStartIndex.call({ lexer: this }, tempSrc);
					if (typeof tempStart === "number" && tempStart >= 0) startIndex = Math.min(startIndex, tempStart);
				});
				if (startIndex < 1e400 && startIndex >= 0) cutSrc = src.substring(0, startIndex + 1);
			}
			if (this.state.top && (token = this.tokenizer.paragraph(cutSrc))) {
				const lastToken = tokens.at(-1);
				if ((lastParagraphClipped || lastToken === lastParagraph && mergeAdjacentParagraphs) && lastToken?.type === "paragraph") {
					lastToken.raw += (lastToken.raw.endsWith("\n") ? "" : "\n") + token.raw;
					lastToken.text += "\n" + token.text;
					this.inlineQueue.pop();
					this.inlineQueue.at(-1).src = lastToken.text;
					lastParagraph = lastToken;
				} else {
					tokens.push(token);
					lastParagraph = token;
				}
				lastParagraphClipped = cutSrc.length !== src.length;
				src = src.substring(token.raw.length);
				continue;
			}
			if (token = this.tokenizer.text(src)) {
				src = src.substring(token.raw.length);
				const lastToken = tokens.at(-1);
				if (lastToken?.type === "text") {
					lastToken.raw += (lastToken.raw.endsWith("\n") ? "" : "\n") + token.raw;
					lastToken.text += "\n" + token.text;
					this.inlineQueue.pop();
					this.inlineQueue.at(-1).src = lastToken.text;
				} else tokens.push(token);
				continue;
			}
			if (src) {
				this.infiniteLoopError(src.charCodeAt(0));
				break;
			}
		}
		this.state.top = true;
		this.state.lastToken = outerLastToken;
		return tokens;
	}
	inline(src, tokens = []) {
		this.inlineQueue.push({
			src,
			tokens
		});
		return tokens;
	}
	/**
	* Does this link text hold a link already? An image does not count: an image
	* may hold a link, a link may not.
	*/
	linkInText(text) {
		if (!text.includes("[")) return false;
		const linkRule = this.tokenizer.rules.inline.link;
		for (const match of text.matchAll(this.tokenizer.rules.inline.blockSkip)) if (linkRule.test(match[0]) && text.charAt(match.index - 1) !== "!") return true;
		for (const match of text.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
			const match0 = match[0];
			const refStart = match0.lastIndexOf("[");
			if (match0.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, normalizeLabel(match0.slice(refStart + 1, -1), this.options.pedantic))) continue;
			if (refStart > 1 && this.linkInText(match0.slice(1, refStart - 1))) continue;
			return true;
		}
		return false;
	}
	/**
	* Lexing/Compiling
	*/
	inlineTokens(src, tokens = []) {
		this.tokenizer.lexer = this;
		const prevLinkParenPossible = this.state.linkParenPossible;
		this.state.linkParenPossible = src.includes(")");
		try {
			return this.#inlineTokensInner(src, tokens);
		} finally {
			this.state.linkParenPossible = prevLinkParenPossible;
		}
	}
	#inlineTokensInner(src, tokens) {
		const hasDelimiter = src.includes("*") || src.includes("_") || src.includes("~");
		const maskedSrc = hasDelimiter || this.options.hooks?.emStrongMask || this.tokenizer.emStrong !== _Tokenizer.prototype.emStrong || this.tokenizer.del !== _Tokenizer.prototype.del ? this.#maskSrc(src) : src;
		if (!hasDelimiter) return this.#tokenizeInlines(src, maskedSrc, tokens);
		beginEmStrongDelCloserScan(this.tokenizer, maskedSrc);
		try {
			return this.#tokenizeInlines(src, maskedSrc, tokens);
		} finally {
			endEmStrongDelCloserScan(this.tokenizer);
		}
	}
	#tokenizeInlines(src, maskedSrc, tokens) {
		let keepPrevChar = false;
		let prevChar = "";
		let srcLength = 1e400;
		while (src) {
			if (src.length < srcLength) srcLength = src.length;
			else {
				this.infiniteLoopError(src.charCodeAt(0));
				break;
			}
			if (!keepPrevChar) prevChar = "";
			keepPrevChar = false;
			let token;
			if (this.options.extensions?.inline?.some((extTokenizer) => {
				if (token = extTokenizer.call({ lexer: this }, src, tokens)) {
					src = src.substring(token.raw.length);
					tokens.push(token);
					return true;
				}
				return false;
			})) continue;
			if (token = this.tokenizer.escape(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.tag(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.link(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.reflink(src, this.tokens.links)) {
				src = src.substring(token.raw.length);
				const lastToken = tokens.at(-1);
				if (token.type === "text" && lastToken?.type === "text") {
					lastToken.raw += token.raw;
					lastToken.text += token.text;
				} else tokens.push(token);
				continue;
			}
			const firstChar = src[0];
			if (firstChar === "*" || firstChar === "_") {
				const pos = maskedSrc.length - src.length;
				if (cachedLastPossibleEmStrongCloserIndex(this.tokenizer, maskedSrc, firstChar) <= pos) {
					let runEnd = 1;
					while (runEnd < src.length && src.charCodeAt(runEnd) === firstChar.charCodeAt(0)) runEnd++;
					const raw = src.substring(0, runEnd);
					const lastToken = tokens.at(-1);
					if (lastToken?.type === "text" && !lastToken.escaped) {
						lastToken.raw += raw;
						lastToken.text += raw;
					} else tokens.push({
						type: "text",
						raw,
						text: raw,
						escaped: false
					});
					src = src.substring(runEnd);
					prevChar = firstChar;
					keepPrevChar = true;
					continue;
				}
			} else if (firstChar === "~") {
				const pos = maskedSrc.length - src.length;
				if (cachedLastPossibleDelCloserIndex(this.tokenizer, maskedSrc) <= pos) {
					let runEnd = 1;
					while (runEnd < src.length && src.charCodeAt(runEnd) === 126) runEnd++;
					const raw = src.substring(0, runEnd);
					const lastToken = tokens.at(-1);
					if (lastToken?.type === "text" && !lastToken.escaped) {
						lastToken.raw += raw;
						lastToken.text += raw;
					} else tokens.push({
						type: "text",
						raw,
						text: raw,
						escaped: false
					});
					src = src.substring(runEnd);
					prevChar = firstChar;
					keepPrevChar = true;
					continue;
				}
			}
			if (token = this.tokenizer.emStrong(src, maskedSrc, prevChar)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.codespan(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.br(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.del(src, maskedSrc, prevChar)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (token = this.tokenizer.autolink(src)) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			if (!this.state.inLink && (token = this.tokenizer.url(src))) {
				src = src.substring(token.raw.length);
				tokens.push(token);
				continue;
			}
			let cutSrc = src;
			if (this.options.extensions?.startInline) {
				let startIndex = 1e400;
				const tempSrc = src.slice(1);
				let tempStart;
				this.options.extensions.startInline.forEach((getStartIndex) => {
					tempStart = getStartIndex.call({ lexer: this }, tempSrc);
					if (typeof tempStart === "number" && tempStart >= 0) startIndex = Math.min(startIndex, tempStart);
				});
				if (startIndex < 1e400 && startIndex >= 0) cutSrc = src.substring(0, startIndex + 1);
			}
			if (token = this.tokenizer.inlineText(cutSrc)) {
				src = src.substring(token.raw.length);
				if (token.raw.slice(-1) !== "_") prevChar = token.raw.slice(-1);
				keepPrevChar = true;
				const lastToken = tokens.at(-1);
				if (lastToken?.type === "text") {
					lastToken.raw += token.raw;
					lastToken.text += token.text;
				} else tokens.push(token);
				continue;
			}
			if (src) {
				this.infiniteLoopError(src.charCodeAt(0));
				break;
			}
		}
		return tokens;
	}
	/**
	* Mask links, code spans, raw html and autolinks. blockSkip finds every
	* `<...>` run, but only real raw html and autolinks take precedence over
	* emphasis: other text in angle brackets, like `<*name*>`, stays unmasked so
	* emphasis can open and close in it. A tag may also run past the first `>`,
	* as in `<a title=">">`, so mask the whole tag.
	*/
	#maskBlocks(src) {
		const { blockSkip, tag, autolink } = this.tokenizer.rules.inline;
		let masked = "";
		let last = 0;
		let match;
		blockSkip.lastIndex = 0;
		while (match = blockSkip.exec(src)) {
			const start = match.index + (match[2] ? match[2].length : 0);
			let end = match.index + match[0].length;
			if (src.charAt(start) === "<") {
				const rest = src.slice(start);
				const html = tag.exec(rest) || autolink.exec(rest);
				if (!html) {
					blockSkip.lastIndex = start + 1;
					continue;
				}
				end = start + html[0].length;
				blockSkip.lastIndex = end;
			}
			masked += src.slice(last, start) + "[" + "a".repeat(end - start - 2) + "]";
			last = end;
		}
		return masked + src.slice(last);
	}
	/**
	* Mask links, code, html and escapes so emStrong and del do not see their
	* delimiters inside them.
	*/
	#maskSrc(src) {
		let maskedSrc = src;
		if (this.tokens.links && src.includes("[")) {
			const reflinkSearch = this.tokenizer.rules.inline.reflinkSearch;
			const maskReflink = (match0) => {
				const refStart = match0.lastIndexOf("[");
				if (!Object.hasOwn(this.tokens.links, normalizeLabel(match0.slice(refStart + 1, -1), this.options.pedantic))) return match0;
				if (refStart > 1 && match0.charAt(0) !== "!") {
					const text = match0.slice(1, refStart - 1);
					if (this.linkInText(text)) return "[" + text.replace(reflinkSearch, maskReflink) + "][" + "a".repeat(match0.length - refStart - 2) + "]";
				}
				return "[" + "a".repeat(match0.length - 2) + "]";
			};
			maskedSrc = maskedSrc.replace(reflinkSearch, maskReflink);
		}
		maskedSrc = maskedSrc.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (match0, code, punct) => {
			if (punct) return "+".repeat(match0.length);
			if (code) return code + match0.slice(code.length, -code.length).replace(/`/g, "+") + code;
			return match0;
		});
		maskedSrc = this.#maskBlocks(maskedSrc);
		maskedSrc = this.options.hooks?.emStrongMask?.call({ lexer: this }, maskedSrc) ?? maskedSrc;
		return maskedSrc;
	}
	infiniteLoopError(byte) {
		const errMsg = "Infinite loop on byte: " + byte;
		if (this.options.silent) console.error(errMsg);
		else throw new Error(errMsg);
	}
};
// src/Renderer.ts
function imageTextTokens(tokens, literal = false) {
	let copy;
	for (let i = 0; i < tokens.length; i++) {
		const token = tokens[i];
		let next = token;
		if (token.type === "codespan" || token.type === "escape" || literal && token.type === "text") {
			const text = escapeHtmlEntities(token.text, true);
			if (text !== token.text) next = {
				...token,
				text
			};
		} else if (token.type === "link" && token.autolink) {
			const text = escapeHtmlEntities(token.text, true);
			const children = token.tokens;
			const nextChildren = children ? children.length === 1 && children[0].type === "text" && children[0].text === token.text ? text !== token.text ? [{
				...children[0],
				text
			}] : children : imageTextTokens(children, true) : children;
			if (text !== token.text || nextChildren !== children) next = nextChildren !== children ? {
				...token,
				text,
				tokens: nextChildren
			} : {
				...token,
				text
			};
		} else if ("tokens" in token && token.tokens) {
			const nextChildren = imageTextTokens(token.tokens, literal);
			if (nextChildren !== token.tokens) next = {
				...token,
				tokens: nextChildren
			};
		}
		if (next !== token) {
			if (!copy) copy = tokens.slice(0, i);
			copy.push(next);
		} else if (copy) copy.push(token);
	}
	return copy || tokens;
}
/**
* Renderer
*/
var _Renderer = class {
	options;
	parser;
	constructor(options) {
		this.options = options || _defaults;
	}
	space(token) {
		return "";
	}
	code({ text, lang, escaped }) {
		const langString = (lang || "").trim().match(other.notSpaceStart)?.[0];
		const code = text ? text.replace(other.endingNewline, "") + "\n" : "";
		if (!langString) return "<pre><code>" + (escaped ? code : escapeHtmlEntities(code, true)) + "</code></pre>\n";
		return "<pre><code class=\"language-" + escapeHtmlEntities(langString) + "\">" + (escaped ? code : escapeHtmlEntities(code, true)) + "</code></pre>\n";
	}
	blockquote({ tokens }) {
		return `<blockquote>\n${this.parser.parse(tokens)}</blockquote>\n`;
	}
	html({ text }) {
		return text;
	}
	def(token) {
		return "";
	}
	heading({ tokens, depth }) {
		return `<h${depth}>${this.parser.parseInline(tokens)}</h${depth}>\n`;
	}
	hr(token) {
		return "<hr>\n";
	}
	list(token) {
		const ordered = token.ordered;
		const start = token.start;
		let body = "";
		for (let j = 0; j < token.items.length; j++) {
			const item = token.items[j];
			body += this.listitem(item);
		}
		const type = ordered ? "ol" : "ul";
		const startAttr = ordered && start !== 1 ? " start=\"" + start + "\"" : "";
		return "<" + type + startAttr + ">\n" + body + "</" + type + ">\n";
	}
	listitem(item) {
		return `<li>${this.parser.parse(item.tokens)}</li>\n`;
	}
	checkbox({ checked }) {
		return "<input " + (checked ? "checked=\"\" " : "") + "disabled=\"\" type=\"checkbox\"> ";
	}
	paragraph({ tokens }) {
		return `<p>${this.parser.parseInline(tokens)}</p>\n`;
	}
	table(token) {
		let header = "";
		let cell = "";
		for (let j = 0; j < token.header.length; j++) cell += this.tablecell(token.header[j]);
		header += this.tablerow({ text: cell });
		let body = "";
		for (let j = 0; j < token.rows.length; j++) {
			const row = token.rows[j];
			cell = "";
			for (let k = 0; k < row.length; k++) cell += this.tablecell(row[k]);
			body += this.tablerow({ text: cell });
		}
		if (body) body = `<tbody>${body}</tbody>`;
		return "<table>\n<thead>\n" + header + "</thead>\n" + body + "</table>\n";
	}
	tablerow({ text }) {
		return `<tr>\n${text}</tr>\n`;
	}
	tablecell(token) {
		const content = this.parser.parseInline(token.tokens);
		const type = token.header ? "th" : "td";
		return (token.align ? `<${type} align="${token.align}">` : `<${type}>`) + content + `</${type}>\n`;
	}
	/**
	* span level renderer
	*/
	strong({ tokens }) {
		return `<strong>${this.parser.parseInline(tokens)}</strong>`;
	}
	em({ tokens }) {
		return `<em>${this.parser.parseInline(tokens)}</em>`;
	}
	codespan({ text }) {
		return `<code>${escapeHtmlEntities(text, true)}</code>`;
	}
	br(token) {
		return "<br>";
	}
	del({ tokens }) {
		return `<del>${this.parser.parseInline(tokens)}</del>`;
	}
	link({ href, title, text, tokens, autolink }) {
		const parsedText = autolink ? escapeHtmlEntities(text, true) : this.parser.parseInline(tokens);
		const cleanHref = cleanUrl(href);
		if (cleanHref === null) return parsedText;
		href = escapeHtmlEntities(cleanHref, autolink);
		let out = "<a href=\"" + href + "\"";
		if (title) out += " title=\"" + escapeHtmlEntities(title) + "\"";
		out += ">" + parsedText + "</a>";
		return out;
	}
	image({ href, title, text, tokens }) {
		if (tokens) text = this.parser.parseInline(imageTextTokens(tokens), this.parser.textRenderer);
		const cleanHref = cleanUrl(href);
		if (cleanHref === null) return escapeHtmlEntities(text);
		href = cleanHref;
		let out = `<img src="${escapeHtmlEntities(href)}" alt="${escapeHtmlEntities(text)}"`;
		if (title) out += ` title="${escapeHtmlEntities(title)}"`;
		out += ">";
		return out;
	}
	text(token) {
		return "tokens" in token && token.tokens ? this.parser.parseInline(token.tokens) : "escaped" in token && token.escaped ? token.text : escapeHtmlEntities(token.text);
	}
};
// src/TextRenderer.ts
/**
* TextRenderer
* returns only the textual part of the token
*/
var _TextRenderer = class {
	parser;
	strong({ text, tokens }) {
		return tokens ? this.parser.parseInline(tokens, this) : text;
	}
	em({ text, tokens }) {
		return tokens ? this.parser.parseInline(tokens, this) : text;
	}
	codespan({ text }) {
		return text;
	}
	del({ text, tokens }) {
		return tokens ? this.parser.parseInline(tokens, this) : text;
	}
	html({ text }) {
		return text;
	}
	text({ text }) {
		return text;
	}
	link({ text, tokens }) {
		return tokens ? this.parser.parseInline(tokens, this) : text;
	}
	image({ text, tokens }) {
		return tokens ? this.parser.parseInline(tokens, this) : text;
	}
	br() {
		return "\n";
	}
	checkbox({ raw }) {
		return raw;
	}
};
// src/Parser.ts
/**
* Parsing & Compiling
*/
var _Parser = class _Parser {
	options;
	renderer;
	textRenderer;
	constructor(options) {
		this.options = options || _defaults;
		this.options.renderer = this.options.renderer || new _Renderer();
		this.renderer = this.options.renderer;
		this.renderer.options = this.options;
		this.renderer.parser = this;
		this.textRenderer = new _TextRenderer();
		this.textRenderer.parser = this;
	}
	/**
	* Static Parse Method
	*/
	static parse(tokens, options) {
		return new _Parser(options).parse(tokens);
	}
	/**
	* Static Parse Inline Method
	*/
	static parseInline(tokens, options) {
		return new _Parser(options).parseInline(tokens);
	}
	/**
	* Parse Loop
	*/
	parse(tokens) {
		this.renderer.parser = this;
		let out = "";
		for (let i = 0; i < tokens.length; i++) {
			const anyToken = tokens[i];
			const rendererExt = this.options.extensions?.renderers;
			if (rendererExt && Object.hasOwn(rendererExt, anyToken.type) && rendererExt[anyToken.type]) {
				const genericToken = anyToken;
				const ret = rendererExt[genericToken.type].call({ parser: this }, genericToken);
				if (ret !== false || ![
					"space",
					"hr",
					"heading",
					"code",
					"table",
					"blockquote",
					"list",
					"checkbox",
					"html",
					"def",
					"paragraph",
					"text"
				].includes(genericToken.type)) {
					out += ret === false ? "" : ret ?? "";
					continue;
				}
			}
			const token = anyToken;
			switch (token.type) {
				case "space":
					out += this.renderer.space(token);
					break;
				case "hr":
					out += this.renderer.hr(token);
					break;
				case "heading":
					out += this.renderer.heading(token);
					break;
				case "code":
					out += this.renderer.code(token);
					break;
				case "table":
					out += this.renderer.table(token);
					break;
				case "blockquote":
					out += this.renderer.blockquote(token);
					break;
				case "list":
					out += this.renderer.list(token);
					break;
				case "checkbox":
					out += this.renderer.checkbox(token);
					break;
				case "html":
					out += this.renderer.html(token);
					break;
				case "def":
					out += this.renderer.def(token);
					break;
				case "paragraph":
					out += this.renderer.paragraph(token);
					break;
				case "text":
					out += this.renderer.text(token);
					break;
				default: {
					const errMsg = "Token with \"" + token.type + "\" type was not found.";
					if (this.options.silent) {
						console.error(errMsg);
						return "";
					} else throw new Error(errMsg);
				}
			}
		}
		return out;
	}
	/**
	* Parse Inline Tokens
	*/
	parseInline(tokens, renderer = this.renderer) {
		this.renderer.parser = this;
		let out = "";
		for (let i = 0; i < tokens.length; i++) {
			const anyToken = tokens[i];
			const rendererExt = this.options.extensions?.renderers;
			if (rendererExt && Object.hasOwn(rendererExt, anyToken.type) && rendererExt[anyToken.type]) {
				const ret = rendererExt[anyToken.type].call({ parser: this }, anyToken);
				if (ret !== false || ![
					"escape",
					"html",
					"link",
					"image",
					"checkbox",
					"strong",
					"em",
					"codespan",
					"br",
					"del",
					"text"
				].includes(anyToken.type)) {
					out += ret === false ? "" : ret ?? "";
					continue;
				}
			}
			const token = anyToken;
			switch (token.type) {
				case "escape":
					out += renderer.text(token);
					break;
				case "html":
					out += renderer.html(token);
					break;
				case "link":
					out += renderer.link(token);
					break;
				case "image":
					out += renderer.image(token);
					break;
				case "checkbox":
					out += renderer.checkbox(token);
					break;
				case "strong":
					out += renderer.strong(token);
					break;
				case "em":
					out += renderer.em(token);
					break;
				case "codespan":
					out += renderer.codespan(token);
					break;
				case "br":
					out += renderer.br(token);
					break;
				case "del":
					out += renderer.del(token);
					break;
				case "text":
					out += renderer.text(token);
					break;
				default: {
					const errMsg = "Token with \"" + token.type + "\" type was not found.";
					if (this.options.silent) {
						console.error(errMsg);
						return "";
					} else throw new Error(errMsg);
				}
			}
		}
		return out;
	}
};
// src/Hooks.ts
var _Hooks = class {
	options;
	block;
	constructor(options) {
		this.options = options || _defaults;
	}
	static passThroughHooks = /* @__PURE__ */ new Set([
		"preprocess",
		"postprocess",
		"processAllTokens",
		"emStrongMask"
	]);
	static passThroughHooksRespectAsync = /* @__PURE__ */ new Set([
		"preprocess",
		"postprocess",
		"processAllTokens"
	]);
	/**
	* Process markdown before marked
	*/
	preprocess(markdown) {
		return markdown;
	}
	/**
	* Process HTML after marked is finished
	*/
	postprocess(html) {
		return html;
	}
	/**
	* Process all tokens before walk tokens
	*/
	processAllTokens(tokens) {
		return tokens;
	}
	/**
	* Mask contents that should not be interpreted as em/strong delimiters
	*/
	emStrongMask(src) {
		return src;
	}
	/**
	* Provide function to tokenize markdown
	*/
	provideLexer(block = this.block) {
		return block ? _Lexer.lex : _Lexer.lexInline;
	}
	/**
	* Provide function to parse tokens
	*/
	provideParser(block = this.block) {
		return block ? _Parser.parse : _Parser.parseInline;
	}
};
// src/Instance.ts
/**
* Append value(s) to values in place, flattening one level like concat
*/
function pushValues(values, value) {
	if (Array.isArray(value)) for (let i = 0; i < value.length; i++) values.push(value[i]);
	else values.push(value);
}
var Marked = class {
	defaults = _getDefaults();
	options = this.setOptions;
	/**
	* Compiles markdown to HTML.
	*
	* To configure hooks, a renderer, or a tokenizer, create a separate `Marked`
	* instance and use `Marked#use` instead of passing them on each call.
	*/
	parse = this.parseMarkdown(true);
	/**
	* Compiles inline markdown to HTML.
	*
	* To configure hooks, a renderer, or a tokenizer, create a separate `Marked`
	* instance and use `Marked#use` instead of passing them on each call.
	*/
	parseInline = this.parseMarkdown(false);
	Parser = _Parser;
	Renderer = _Renderer;
	TextRenderer = _TextRenderer;
	Lexer = _Lexer;
	Tokenizer = _Tokenizer;
	Hooks = _Hooks;
	constructor(...args) {
		this.use(...args);
	}
	/**
	* Run callback for every token
	*/
	walkTokens(tokens, callback) {
		const values = [];
		for (const token of tokens) {
			pushValues(values, callback.call(this, token));
			switch (token.type) {
				case "table": {
					const tableToken = token;
					for (const cell of tableToken.header) pushValues(values, this.walkTokens(cell.tokens, callback));
					for (const row of tableToken.rows) for (const cell of row) pushValues(values, this.walkTokens(cell.tokens, callback));
					break;
				}
				case "list": {
					const listToken = token;
					pushValues(values, this.walkTokens(listToken.items, callback));
					break;
				}
				default: {
					const genericToken = token;
					if (this.defaults.extensions?.childTokens?.[genericToken.type]) this.defaults.extensions.childTokens[genericToken.type].forEach((childTokens) => {
						if (genericToken[childTokens]) {
							const tokens = genericToken[childTokens].flat(1e400);
							pushValues(values, this.walkTokens(tokens, callback));
						}
					});
					else if (genericToken.tokens) pushValues(values, this.walkTokens(genericToken.tokens, callback));
				}
			}
		}
		return values;
	}
	/**
	* Registers extensions with this Marked instance.
	*
	* The `renderer`, `tokenizer`, and `hooks` objects may each contain only the
	* methods that should be overridden. Their methods are merged with built-in
	* behavior and extensions registered by earlier calls.
	*
	* Use this method when supplying only some hook methods.
	*/
	use(...args) {
		const extensions = this.defaults.extensions || {
			renderers: Object.create(null),
			childTokens: Object.create(null)
		};
		args.forEach((pack) => {
			const opts = { ...pack };
			opts.async = this.defaults.async || opts.async || false;
			if (pack.extensions) {
				pack.extensions.forEach((ext) => {
					if (!ext.name) throw new Error("extension name required");
					if ("renderer" in ext && ext.renderer) {
						const extRenderer = ext.renderer;
						const prevRenderer = extensions.renderers[ext.name];
						if (prevRenderer) extensions.renderers[ext.name] = function(...args) {
							let ret = extRenderer.apply(this, args);
							if (ret === false) ret = prevRenderer.apply(this, args);
							return ret;
						};
						else extensions.renderers[ext.name] = extRenderer;
					}
					if ("tokenizer" in ext && ext.tokenizer) {
						if (!ext.level || ext.level !== "block" && ext.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
						const extLevel = extensions[ext.level];
						if (extLevel) extLevel.unshift(ext.tokenizer);
						else extensions[ext.level] = [ext.tokenizer];
						if (ext.start) {
							if (ext.level === "block") {
								if (extensions.startBlock) extensions.startBlock.push(ext.start);
								else extensions.startBlock = [ext.start];
							} else if (ext.level === "inline") {
								if (extensions.startInline) extensions.startInline.push(ext.start);
								else extensions.startInline = [ext.start];
							}
						}
					}
					if ("childTokens" in ext && ext.childTokens) extensions.childTokens[ext.name] = ext.childTokens;
				});
				opts.extensions = extensions;
			}
			if (pack.renderer) {
				const renderer = this.defaults.renderer || new _Renderer(this.defaults);
				for (const prop in pack.renderer) {
					if (!(prop in renderer)) throw new Error(`renderer '${prop}' does not exist`);
					if (["options", "parser"].includes(prop)) continue;
					const rendererProp = prop;
					const rendererFunc = pack.renderer[rendererProp];
					if (rendererFunc === void 0) continue;
					const prevRenderer = renderer[rendererProp];
					renderer[rendererProp] = (...args) => {
						let ret = rendererFunc.apply(renderer, args);
						if (ret === false) ret = prevRenderer.apply(renderer, args);
						return ret === false ? "" : ret ?? "";
					};
				}
				opts.renderer = renderer;
			}
			if (pack.tokenizer) {
				const tokenizer = this.defaults.tokenizer || new _Tokenizer(this.defaults);
				for (const prop in pack.tokenizer) {
					if (!(prop in tokenizer)) throw new Error(`tokenizer '${prop}' does not exist`);
					if ([
						"options",
						"rules",
						"lexer"
					].includes(prop)) continue;
					const tokenizerProp = prop;
					const tokenizerFunc = pack.tokenizer[tokenizerProp];
					if (tokenizerFunc === void 0) continue;
					const prevTokenizer = tokenizer[tokenizerProp];
					tokenizer[tokenizerProp] = (...args) => {
						let ret = tokenizerFunc.apply(tokenizer, args);
						if (ret === false) ret = prevTokenizer.apply(tokenizer, args);
						return ret;
					};
				}
				opts.tokenizer = tokenizer;
			}
			if (pack.hooks) {
				const hooks = this.defaults.hooks || new _Hooks();
				for (const prop in pack.hooks) {
					if (!(prop in hooks)) throw new Error(`hook '${prop}' does not exist`);
					if (["options", "block"].includes(prop)) continue;
					const hooksProp = prop;
					const hooksFunc = pack.hooks[hooksProp];
					if (hooksFunc === void 0) continue;
					const prevHook = hooks[hooksProp];
					if (_Hooks.passThroughHooks.has(prop)) hooks[hooksProp] = (arg) => {
						if (hooks.options.async && _Hooks.passThroughHooksRespectAsync.has(prop)) return (async () => {
							const ret = await hooksFunc.call(hooks, arg);
							return prevHook.call(hooks, ret);
						})();
						const ret = hooksFunc.call(hooks, arg);
						return prevHook.call(hooks, ret);
					};
					else hooks[hooksProp] = (...args) => {
						if (hooks.options.async) return (async () => {
							let ret = await hooksFunc.apply(hooks, args);
							if (ret === false) ret = await prevHook.apply(hooks, args);
							return ret;
						})();
						let ret = hooksFunc.apply(hooks, args);
						if (ret === false) ret = prevHook.apply(hooks, args);
						return ret;
					};
				}
				opts.hooks = hooks;
			}
			if (pack.walkTokens) {
				const walkTokens = this.defaults.walkTokens;
				const packWalktokens = pack.walkTokens;
				opts.walkTokens = function(token) {
					const values = [];
					pushValues(values, packWalktokens.call(this, token));
					if (walkTokens) pushValues(values, walkTokens.call(this, token));
					return values;
				};
			}
			this.defaults = {
				...this.defaults,
				...opts
			};
		});
		return this;
	}
	setOptions(opt) {
		this.defaults = {
			...this.defaults,
			...opt
		};
		return this;
	}
	lexer(src, options) {
		return _Lexer.lex(src, options ?? this.defaults);
	}
	parser(tokens, options) {
		return _Parser.parse(tokens, options ?? this.defaults);
	}
	parseMarkdown(blockType) {
		const parse = (src, options) => {
			const origOpt = { ...options };
			const opt = {
				...this.defaults,
				...origOpt
			};
			const throwError = this.onError(!!opt.silent, !!opt.async);
			if (this.defaults.async === true && origOpt.async === false) return throwError(/* @__PURE__ */ new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
			if (typeof src === "undefined" || src === null) return throwError(/* @__PURE__ */ new Error("marked(): input parameter is undefined or null"));
			if (typeof src !== "string") return throwError(/* @__PURE__ */ new Error("marked(): input parameter is of type " + Object.prototype.toString.call(src) + ", string expected"));
			if (opt.hooks) {
				opt.hooks.options = opt;
				opt.hooks.block = blockType;
			}
			if (opt.async) return (async () => {
				const processedSrc = opt.hooks ? await opt.hooks.preprocess(src) : src;
				const tokens = await (opt.hooks ? await opt.hooks.provideLexer(blockType) : blockType ? _Lexer.lex : _Lexer.lexInline)(processedSrc, opt);
				const processedTokens = opt.hooks ? await opt.hooks.processAllTokens(tokens) : tokens;
				if (opt.walkTokens) await Promise.all(this.walkTokens(processedTokens, opt.walkTokens));
				const html = await (opt.hooks ? await opt.hooks.provideParser(blockType) : blockType ? _Parser.parse : _Parser.parseInline)(processedTokens, opt);
				return opt.hooks ? await opt.hooks.postprocess(html) : html;
			})().catch(throwError);
			try {
				if (opt.hooks) src = opt.hooks.preprocess(src);
				let tokens = (opt.hooks ? opt.hooks.provideLexer(blockType) : blockType ? _Lexer.lex : _Lexer.lexInline)(src, opt);
				if (opt.hooks) tokens = opt.hooks.processAllTokens(tokens);
				if (opt.walkTokens) this.walkTokens(tokens, opt.walkTokens);
				let html = (opt.hooks ? opt.hooks.provideParser(blockType) : blockType ? _Parser.parse : _Parser.parseInline)(tokens, opt);
				if (opt.hooks) html = opt.hooks.postprocess(html);
				return html;
			} catch (e) {
				return throwError(e);
			}
		};
		return parse;
	}
	onError(silent, async) {
		return (error) => {
			const e = error instanceof Error ? error : new Error(String(error));
			e.message += "\nPlease report this to https://github.com/markedjs/marked.";
			if (silent) {
				const msg = "<p>An error occurred:</p><pre>" + escapeHtmlEntities(e.message + "", true) + "</pre>";
				if (async) return Promise.resolve(msg);
				return msg;
			}
			if (async) return Promise.reject(e);
			throw e;
		};
	}
};
export { Marked };
