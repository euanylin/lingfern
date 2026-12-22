// ELD groups Malay and Indonesian under Malay. Only resolve that pair
// in word context. Strong orthographic contrasts outweigh usages common
// to both varieties, and the caller still requires a dictionary hit.
const ind=/^(?:indonesia|bahwa|karena|yaitu|bisa|memiliki|meskipun|berbagai|saja|sepeda|obat|sehat|kesehatan|telepon|berbeda|kualitas|kantor|mencoba|informasi|jepang|eropa|prancis|agustus|desember|senin|kamis|mobil|perusahaan|pemerintah|polisi|serikat|layanan|sebagian|lainnya|(?:ke|mem|di)?(?:beda|sehat|butuh|biaya)\w*|[a-z]+(?:itas|isasi|kasi))$/;
const msa=/^(?:malaysia|melayu|kanak-kanak|bahawa|kerana|iaitu|ialah|daripada|boleh|sahaja|syarikat|berbeza|mempunyai|apabila|basikal|ubat|sihat|kesihatan|telefon|kualiti|maklumat|jepun|eropah|perancis|ogos|disember|isnin|khamis|polis|perkhidmatan|sebahagian|pelbagai|bahagian|pelancong|pelancongan|walaupun|terdapat|tiada|sebarang|(?:ke|mem|di)?(?:beza|sihat|cuba|khidmat)\w*|[a-z]+iti)$/;
const indWeak=/^(?:dari|harus|setelah|ketika|saat|sekitar|selama|hingga|mulai|wilayah|lain|terjadi|sudah|sedang|melakukan|mengatakan|memberikan|bagian|dapat|tetap|hanya|disebut|kota|warga|keadaan)$/;
const msWeak=/^(?:kepada|beliau|bandar|semula|selepas|semasa|perlu|telah|masa|ia|bagi|sesuatu|kerajaan|berlaku|kawasan|tempatan|kedai|kebanyakan|berkata|ramai|perkara|berkenaan|kereta|mengambil|pihak|mendapat)$/;

export function malindoContext(source:string,context:string,hint:string,entries:Map<string,string[]>) {
  const words=new Set(context.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g)??[]);
  // An unrelated example must not displace an established homograph.
  if(!words.has(source.trim().toLowerCase()))return '';
  let score=0;
  for(const token of words){
    if(ind.test(token))score+=4;
    else if(msa.test(token))score-=4;
    else if(indWeak.test(token))score++;
    else if(msWeak.test(token))score--;
    // Only a spelling contrast backed by one dictionary helps. Repeated
    // words, shared entries and productive extensions do not vote twice.
    const rows=entries.get(token);
    if(!rows)continue;
    let scope=0;
    for(const row of rows)if(row[2]!=='1')scope|=Number(row[0]);
    if(scope===1)score+=3;
    if(scope===2)score-=3;
  }
  return score===0?hint:score>0?'id':'ms';
}
