import base64,json,pathlib,sys
P=pathlib.Path(__file__).resolve().parent
def src(name):return (P/name).read_text(encoding='utf-8')
data=base64.b64encode((P/'snapshot.zip').read_bytes()).decode()
js='\n'.join(src(x+'.js') for x in ['import','model','engine','replay'] if (P/(x+'.js')).exists())
js+='\nconst seed="'+data+'";\nconst labels='+src('labels.json')+';\n'+src('ui.js')
out=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else P/'index.html'
out.write_text(src('index.template').replace('/*__APP__*/',js.replace('</script','<\\/script')),encoding='utf-8')
