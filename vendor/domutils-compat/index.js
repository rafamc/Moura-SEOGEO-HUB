// O domutils 4 corrige as falhas de HTML muito aninhado, mas deixou de
// reexportar estas funções do domhandler. O css-select 5 e o cheerio-select 2
// (dependências do cheerio 1.2) ainda as procuram aqui.
export * from "domutils-v4";
export { isTag, isCDATA, isText, isComment, isDocument, hasChildren } from "domhandler-v6";
