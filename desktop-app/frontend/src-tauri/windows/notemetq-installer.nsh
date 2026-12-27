!macro NSIS_HOOK_PREINSTALL
  MessageBox MB_YESNO|MB_ICONINFORMATION "NOTEMETQ Setup$\r$\n$\r$\nProduct: NOTEMETQ$\r$\nOrganization: NOTQSHO$\r$\nDeveloper: Yatharth Shrivastava$\r$\n$\r$\nDo you want to continue with this installation?" IDYES notemetq_install_confirmed
  Abort
  notemetq_install_confirmed:
!macroend
