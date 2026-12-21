// Shared by the editor and the exported manifests. Never copy character
// state, reference images, fitted IDs or brush strokes into this report.
export function faceCapabilities(look,kind='glb'){
  const output=look?.faceFidelity===true?look.fiberOutput??'strands':'none'
  const report={version:1,kind,skin:'Omitted',eyes:'Omitted',mouth:'Omitted',hair:'Omitted',motion:'Static',limitations:[]}
  if(kind==='project')return {...report,skin:'Editable materials',eyes:'Eye settings',mouth:'Dental and lip settings',
    hair:'Editable layers and strokes',motion:'Saved pose and rig settings'}
  if(kind==='faceCurves'){
    if(output!=='none')report.hair='Alembic curves with diameters, color, IDs and skin bindings'
    report.limitations.push('Only exposed strands become curves. Cards stay in GLB. Rebind to the matching body for animation.')
    return report
  }
  if(kind==='maps'||kind==='faceMaps'){
    report.skin='Color, normals, roughness and occlusion at the current pose'
    if(output!=='none')report.hair=['bake','both'].includes(output)?'Root and shaft maps plus a skin composite':'Root and shaft maps'
    if(['bake','both'].includes(output))report.limitations.push('Use the skin composite only after hiding the matching strands.')
    return report
  }
  if(kind==='obj'){
    report.skin=report.eyes=report.mouth='Posed geometry'
    if(output!=='none')report.hair='Posed ribbons or cards'
    report.limitations.push('No textures, lighting or rig. Bake mode keeps the geometry in OBJ.')
    return report
  }
  const posed=kind==='glb'||kind==='assembly'
  report.skin=posed?'Color, roughness and normals at the bind pose':'Neutral color, roughness and normals'
  report.eyes='Opaque eye materials with iris relief'
  report.mouth='Fitted dentition with baked pigment and surface maps'
  if(output==='bake'){
    report.hair='Skin projection with separate lash geometry'
    report.limitations.push('Projection loses silhouette and parallax. Long tips can extend beyond the bake reach.')
  }else if(output!=='none'){
    report.hair=kind==='assembly'?'Skinned ribbons and separate editable curves':'Skinned ribbons or lash cards'
    report.limitations.push('Standard materials approximate fiber lighting. Fine strands need antialiasing.')
    if(kind==='animation'||kind==='assembly')
      report.limitations.push('Four-weight skinning approximates root motion. Use multi-weight animation for close shots in compatible viewers.')
  }
  report.motion=({
    glb:'Current pose as bind, body joints only',
    game:'Neutral game rig with facial blendshapes',
    animation:'Neutral body and face rig with selected clips and optional shapes',
    performance:'Joint animation on the neutral body and face rig',
    assembly:'Posed model plus neutral animation GLB when rigged'
  })[kind]??report.motion
  report.limitations.push('Skin shading, eye optics and mouth lighting stay in Humanoit. Surface maps are static.')
  return report
}
