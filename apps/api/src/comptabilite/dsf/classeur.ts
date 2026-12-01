import { ecrireZip, lireZip, type EntreeZip } from './zip';

// Modification ciblée d'un classeur Excel existant : seules les cellules écrites changent,
// la mise en forme, les protections et les autres feuilles restent intactes

const decoder = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');

const encoder = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function indexColonne(reference: string): number {
  const lettres = /^[A-Z]+/.exec(reference)?.[0] ?? '';
  return [...lettres].reduce((t, l) => t * 26 + l.charCodeAt(0) - 64, 0);
}

function motifCellule(reference: string): RegExp {
  return new RegExp(
    `<c r="${reference}"((?:\\s[^>]*?)?)(?:/>|>([\\s\\S]*?)</c>)`,
  );
}

export class Classeur {
  private readonly entrees: EntreeZip[];
  private readonly textes = new Map<string, string>();
  private readonly partages: string[];
  private readonly feuilles = new Map<string, string>();

  constructor(fichier: Buffer) {
    this.entrees = lireZip(fichier);
    const partages = this.texte('xl/sharedStrings.xml', false) ?? '';
    this.partages = [...partages.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
      decoder(
        [...m[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
          .map((t) => t[1])
          .join(''),
      ),
    );
    const classeur = this.texte('xl/workbook.xml') ?? '';
    const liens = this.texte('xl/_rels/workbook.xml.rels') ?? '';
    for (const m of classeur.matchAll(
      /<sheet\s[^>]*?name="([^"]*)"[^>]*?r:id="([^"]*)"/g,
    )) {
      const cible = new RegExp(
        `Id="${m[2]}"[^>]*?Target="([^"]*)"|Target="([^"]*)"[^>]*?Id="${m[2]}"`,
      ).exec(liens);
      const chemin = cible?.[1] ?? cible?.[2];
      if (chemin) {
        this.feuilles.set(
          decoder(m[1]),
          chemin.startsWith('/') ? chemin.slice(1) : `xl/${chemin}`,
        );
      }
    }
  }

  private texte(nom: string, obligatoire = true): string | null {
    const deja = this.textes.get(nom);
    if (deja !== undefined) return deja;
    const entree = this.entrees.find((e) => e.nom === nom);
    if (!entree) {
      if (obligatoire) throw new Error(`Partie absente du classeur : ${nom}`);
      return null;
    }
    const contenu = entree.donnees.toString('utf8');
    this.textes.set(nom, contenu);
    return contenu;
  }

  private chemin(feuille: string): string {
    const chemin = this.feuilles.get(feuille);
    if (!chemin) throw new Error(`Feuille absente du modèle : ${feuille}`);
    return chemin;
  }

  // Texte affiché par une cellule (chaîne partagée, texte en ligne ou valeur)
  lire(feuille: string, reference: string): string {
    const xml = this.texte(this.chemin(feuille)) ?? '';
    const m = motifCellule(reference).exec(xml);
    if (!m) return '';
    const attributs = m[1] ?? '';
    const corps = m[2] ?? '';
    const valeur = /<v>([\s\S]*?)<\/v>/.exec(corps)?.[1];
    if (/\st="s"/.test(attributs)) return this.partages[Number(valeur)] ?? '';
    if (/\st="inlineStr"/.test(attributs)) {
      return decoder(
        [...corps.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
          .map((t) => t[1])
          .join(''),
      );
    }
    return valeur === undefined ? '' : decoder(valeur);
  }

  // Écrit une valeur (la formule éventuelle est remplacée), en gardant le style de la cellule
  ecrire(feuille: string, reference: string, valeur: number | string): void {
    const chemin = this.chemin(feuille);
    let xml = this.texte(chemin) ?? '';
    const m = motifCellule(reference).exec(xml);
    const style = m ? (/\ss="(\d+)"/.exec(m[1] ?? '')?.[0] ?? '') : '';
    const cellule =
      typeof valeur === 'number'
        ? `<c r="${reference}"${style}><v>${valeur}</v></c>`
        : `<c r="${reference}"${style} t="inlineStr"><is><t xml:space="preserve">${encoder(valeur)}</t></is></c>`;
    if (m) {
      xml = xml.slice(0, m.index) + cellule + xml.slice(m.index + m[0].length);
    } else {
      const ligne = Number(/\d+$/.exec(reference)?.[0]);
      const motifLigne = new RegExp(
        `<row r="${ligne}"((?:\\s[^>]*?)?)(/>|>([\\s\\S]*?)</row>)`,
      );
      const r = motifLigne.exec(xml);
      if (!r)
        throw new Error(`Ligne ${ligne} absente de la feuille ${feuille}`);
      const cellules = r[3] ?? '';
      const colonne = indexColonne(reference);
      const suivante = [...cellules.matchAll(/<c r="([A-Z]+)\d+"/g)].find(
        (c) => indexColonne(c[1]) > colonne,
      );
      const nouvelles =
        suivante?.index === undefined
          ? cellules + cellule
          : cellules.slice(0, suivante.index) +
            cellule +
            cellules.slice(suivante.index);
      const remplacee = `<row r="${ligne}"${r[1] ?? ''}>${nouvelles}</row>`;
      xml =
        xml.slice(0, r.index) + remplacee + xml.slice(r.index + r[0].length);
    }
    this.textes.set(chemin, xml);
  }

  // Classeur final : Excel recalcule les formules à l'ouverture
  enregistrer(): Buffer {
    const classeur = (this.texte('xl/workbook.xml') ?? '').replace(
      /<calcPr\b[^>]*?\/>/,
      (calc) =>
        calc.includes('fullCalcOnLoad')
          ? calc
          : calc.replace('<calcPr', '<calcPr fullCalcOnLoad="1"'),
    );
    this.textes.set('xl/workbook.xml', classeur);
    // La chaîne de calcul est reconstruite par Excel : l'ancienne ne correspond plus
    const liens = (this.texte('xl/_rels/workbook.xml.rels') ?? '').replace(
      /<Relationship\s[^>]*?Target="calcChain\.xml"[^>]*?\/>/,
      '',
    );
    this.textes.set('xl/_rels/workbook.xml.rels', liens);
    const types = (this.texte('[Content_Types].xml') ?? '').replace(
      /<Override\s[^>]*?PartName="\/xl\/calcChain\.xml"[^>]*?\/>/,
      '',
    );
    this.textes.set('[Content_Types].xml', types);

    return ecrireZip(
      this.entrees
        .filter((e) => e.nom !== 'xl/calcChain.xml')
        .map((e) => {
          const texte = this.textes.get(e.nom);
          return texte === undefined
            ? e
            : { nom: e.nom, donnees: Buffer.from(texte, 'utf8') };
        }),
    );
  }
}
