import {theme} from './theme';

// Visual primitives for individual tool workspaces only. Keep layout, data,
// native keyboard handling and each feature's validation in its own screen.
const C=theme.colors;
export const toolInterface={
 header:{paddingHorizontal:16,paddingTop:12,paddingBottom:12,gap:10},
 back:{width:44,height:44,borderRadius:22,backgroundColor:C.white,borderWidth:1,borderColor:C.line},
 breadcrumb:{paddingHorizontal:12,minHeight:44,borderRadius:22,backgroundColor:C.white,borderWidth:1,borderColor:C.line,alignSelf:'flex-start' as const},
 title:{fontSize:26,fontWeight:'800' as const,letterSpacing:-.65},
 kicker:{fontSize:11,fontWeight:'700' as const,letterSpacing:.45},
 content:{paddingHorizontal:16},
 panel:{borderRadius:20,borderWidth:1,borderColor:'#DCE5E2',shadowOpacity:0,elevation:0},
 hero:{borderRadius:22},
 section:{fontSize:18,fontWeight:'800' as const,letterSpacing:-.3},
 label:{fontSize:13,fontWeight:'700' as const},
 input:{minHeight:50,borderRadius:13,borderWidth:1,borderColor:'#D5E1DD',backgroundColor:'#F6F8F7',paddingHorizontal:13,paddingVertical:11,fontSize:15},
 primary:{minHeight:52,borderRadius:26},
 primaryText:{fontSize:15,fontWeight:'700' as const},
 secondary:{minHeight:46,borderRadius:23},
 smallAction:{minHeight:44,borderRadius:22},
 result:{backgroundColor:C.tealTint,borderRadius:18,borderWidth:1,borderColor:'#CFDFDA',padding:16,gap:12},
 resultValue:{fontSize:18,fontWeight:'800' as const,color:C.teal},
 footer:{paddingHorizontal:16,paddingTop:12,paddingBottom:12,borderTopWidth:1,borderTopColor:C.line,backgroundColor:C.white},
} as const;
