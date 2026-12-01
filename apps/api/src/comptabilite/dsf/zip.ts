import { deflateRawSync, inflateRawSync } from 'node:zlib';

// Lecture et écriture des archives zip (un fichier .xlsx est un zip de fichiers XML)

export interface EntreeZip {
  nom: string;
  donnees: Buffer;
}

const TABLE_CRC = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(donnees: Buffer): number {
  let c = 0xffffffff;
  for (const octet of donnees) c = TABLE_CRC[(c ^ octet) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const SIGNATURE_LOCALE = 0x04034b50;
const SIGNATURE_CENTRALE = 0x02014b50;
const SIGNATURE_FIN = 0x06054b50;

export function lireZip(fichier: Buffer): EntreeZip[] {
  let fin = -1;
  const limite = Math.max(0, fichier.length - 65_557);
  for (let i = fichier.length - 22; i >= limite; i--) {
    if (fichier.readUInt32LE(i) === SIGNATURE_FIN) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error('Archive zip invalide');
  const nombre = fichier.readUInt16LE(fin + 10);
  let position = fichier.readUInt32LE(fin + 16);
  const entrees: EntreeZip[] = [];
  for (let i = 0; i < nombre; i++) {
    if (fichier.readUInt32LE(position) !== SIGNATURE_CENTRALE) {
      throw new Error('Répertoire zip invalide');
    }
    const methode = fichier.readUInt16LE(position + 10);
    const tailleCompressee = fichier.readUInt32LE(position + 20);
    const longueurNom = fichier.readUInt16LE(position + 28);
    const longueurExtra = fichier.readUInt16LE(position + 30);
    const longueurCommentaire = fichier.readUInt16LE(position + 32);
    const locale = fichier.readUInt32LE(position + 42);
    const nom = fichier.toString(
      'utf8',
      position + 46,
      position + 46 + longueurNom,
    );
    if (fichier.readUInt32LE(locale) !== SIGNATURE_LOCALE) {
      throw new Error('En-tête zip invalide');
    }
    const debut =
      locale +
      30 +
      fichier.readUInt16LE(locale + 26) +
      fichier.readUInt16LE(locale + 28);
    const brut = fichier.subarray(debut, debut + tailleCompressee);
    let donnees: Buffer;
    if (methode === 0) donnees = Buffer.from(brut);
    else if (methode === 8) donnees = inflateRawSync(brut);
    else throw new Error(`Compression zip non prise en charge (${methode})`);
    entrees.push({ nom, donnees });
    position += 46 + longueurNom + longueurExtra + longueurCommentaire;
  }
  return entrees;
}

export function ecrireZip(entrees: EntreeZip[]): Buffer {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let decalage = 0;
  for (const entree of entrees) {
    const nom = Buffer.from(entree.nom, 'utf8');
    const compresse = deflateRawSync(entree.donnees);
    const crc = crc32(entree.donnees);

    const locale = Buffer.alloc(30);
    locale.writeUInt32LE(SIGNATURE_LOCALE, 0);
    locale.writeUInt16LE(20, 4);
    locale.writeUInt16LE(0x0800, 6); // noms en UTF-8
    locale.writeUInt16LE(8, 8);
    locale.writeUInt16LE(0, 10);
    locale.writeUInt16LE(0x0021, 12); // 1er janvier 1980
    locale.writeUInt32LE(crc, 14);
    locale.writeUInt32LE(compresse.length, 18);
    locale.writeUInt32LE(entree.donnees.length, 22);
    locale.writeUInt16LE(nom.length, 26);
    locale.writeUInt16LE(0, 28);
    locales.push(locale, nom, compresse);

    const centrale = Buffer.alloc(46);
    centrale.writeUInt32LE(SIGNATURE_CENTRALE, 0);
    centrale.writeUInt16LE(20, 4);
    centrale.writeUInt16LE(20, 6);
    centrale.writeUInt16LE(0x0800, 8);
    centrale.writeUInt16LE(8, 10);
    centrale.writeUInt16LE(0, 12);
    centrale.writeUInt16LE(0x0021, 14);
    centrale.writeUInt32LE(crc, 16);
    centrale.writeUInt32LE(compresse.length, 20);
    centrale.writeUInt32LE(entree.donnees.length, 24);
    centrale.writeUInt16LE(nom.length, 28);
    centrale.writeUInt32LE(decalage, 42);
    centrales.push(centrale, nom);

    decalage += 30 + nom.length + compresse.length;
  }
  const tailleCentrale = centrales.reduce((t, b) => t + b.length, 0);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(SIGNATURE_FIN, 0);
  fin.writeUInt16LE(entrees.length, 8);
  fin.writeUInt16LE(entrees.length, 10);
  fin.writeUInt32LE(tailleCentrale, 12);
  fin.writeUInt32LE(decalage, 16);
  return Buffer.concat([...locales, ...centrales, fin]);
}
