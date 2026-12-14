# Uses Microsoft Word to fill in the contents page and export a PDF.
$ErrorActionPreference = 'Stop'
$docx = (Resolve-Path (Join-Path $PSScriptRoot '..\submission\Namma-Neeru-Documentation.docx')).Path
$word = New-Object -ComObject Word.Application
try {
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $doc = $word.Documents.Open($docx)
    $doc.TablesOfContents.Item(1).Update()
    $doc.Save()
    $doc.ExportAsFixedFormat([IO.Path]::ChangeExtension($docx, '.pdf'), 17)
    $doc.Close($false)
} finally {
    $word.Quit()
}
