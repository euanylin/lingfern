// Standalone test reference. No data or binaries from this tool go into the application.
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import zemberek.morphology.TurkishMorphology;

public class CheckTurkish {
  public static void main(String[] args) throws Exception {
    var morphology=TurkishMorphology.createWithDefaults();
    var reader=new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    var out=new PrintWriter(new BufferedWriter(new OutputStreamWriter(System.out,StandardCharsets.UTF_8)));
    for(String word;(word=reader.readLine())!=null;){
      var options=new LinkedHashSet<String>();
      for(var item:morphology.analyze(word)){
        if(item.isUnknown())continue;
        var seq=new StringJoiner(" ");
        for(var p:item.getMorphemeDataList())if(!p.surface.isEmpty())seq.add(p.surface);
        options.add(item.getDictionaryItem().root+"|"+seq+"|"+item.formatLong());
      }
      out.println(word+"\t"+String.join("\t",options));
    }
    out.flush();
  }
}
