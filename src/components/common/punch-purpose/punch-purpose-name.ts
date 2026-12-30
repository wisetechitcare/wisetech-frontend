/** "WT/PROJECT/22-23/325 - RNA Mirage" -> "RNA Mirage". Only a leading part with a digit is a number. */
export const purposeNameOf = (label: string): string => label.replace(/^(?=\S*\d)\S+ - (?=\S)/, '');
