// global alignment with a substitution matrix; free end gaps on the reference side. map[j]=index in ref for ocr char j, or -1
#include <stdlib.h>
#include <string.h>
int nw(const int*a,int n,const int*b,int m,const float*S,int K,float ga,float gb,int*map){
  // a=ref (gap ga when a ref char has no ocr char), b=ocr (gap gb when an ocr char has no ref char)
  float*p=malloc(sizeof(float)*(m+1)),*q=malloc(sizeof(float)*(m+1)); unsigned char*T=malloc((size_t)(n+1)*(m+1));
  p[0]=0; T[0]=0; for(int j=1;j<=m;j++){p[j]=p[j-1]+gb;T[j]=2;}
  for(int i=1;i<=n;i++){ q[0]=0; T[(size_t)i*(m+1)]=1;
    for(int j=1;j<=m;j++){ float d=p[j-1]+S[a[i-1]*K+b[j-1]],u=p[j]+(j==m?0:ga),l=q[j-1]+gb; unsigned char t=0; float v=d; if(u>v){v=u;t=1;} if(l>v){v=l;t=2;} q[j]=v; T[(size_t)i*(m+1)+j]=t; }
    float*x=p;p=q;q=x; }
  int i=n,j=m; for(int k=0;k<m;k++)map[k]=-1;
  while(i>0||j>0){ unsigned char t=(i==0)?2:(j==0)?1:T[(size_t)i*(m+1)+j]; if(t==0){map[j-1]=i-1;i--;j--;} else if(t==1)i--; else j--; }
  free(p);free(q);free(T); return 0; }
