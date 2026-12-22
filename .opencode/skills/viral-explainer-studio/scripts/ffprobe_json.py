import json, os, argparse, subprocess, sys

def probe(path):
    cmd=['ffprobe','-v','error','-print_format','json','-show_format','-show_streams', path]
    r=subprocess.run(cmd,capture_output=True,text=True,encoding='utf-8',errors='replace')
    if r.returncode!=0: raise SystemExit(r.stderr)
    return json.loads(r.stdout)

p=argparse.ArgumentParser()
p.add_argument('file')
a=p.parse_args()
info=probe(a.file)
fmt=info.get('format',{}); streams=info.get('streams',[])
out={'file':a.file,'format':fmt.get('format_name'),'duration':float(fmt.get('duration',0) or 0),'size':int(fmt.get('size',0) or 0),'bit_rate':int(fmt.get('bit_rate',0) or 0),'streams':[]}
for s in streams:
    out['streams'].append({k:s.get(k) for k in ['codec_type','codec_name','width','height','r_frame_rate','avg_frame_rate','pix_fmt','sample_rate','channels','duration']})
print(json.dumps(out, indent=2))
