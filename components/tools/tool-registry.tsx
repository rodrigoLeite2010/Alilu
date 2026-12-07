import type { ComponentType } from "react";
import { ImageTool } from "@/components/tools/image/ImageTool";
import { PdfOrganizerTool } from "@/components/tools/pdf-organizer/PdfOrganizerTool";
import { CsvTool } from "@/components/tools/csv/CsvTool";
import { JsonTool, TextCompareTool } from "@/components/tools/data-text/DataTextTools";
import { ZipTool } from "@/components/tools/zip/ZipTool";
import { MediaExtractTool } from "@/components/tools/media-extract/MediaExtractTool";
import { base64ToolComponents } from "@/components/tools/base64/base64-registry";
import { ReceiptTool } from "@/components/tools/receipt/ReceiptTool";
import { CompoundInterestTool } from "@/components/tools/compound-interest/CompoundInterestTool";
import { FinancingTool } from "@/components/tools/financing/FinancingTool";
import { PercentageTool } from "@/components/tools/percentage/PercentageTool";
import { MarkupTool } from "@/components/tools/markup/MarkupTool";
import { ProfitMarginTool } from "@/components/tools/profit-margin/ProfitMarginTool";
import { BusinessDaysTool } from "@/components/tools/business-days/BusinessDaysTool";
import { BillSplitTool } from "@/components/tools/bill-split/BillSplitTool";
import { OvertimeTool } from "@/components/tools/overtime/OvertimeTool";
import { ParcelamentoTool } from "@/components/tools/parcelamento/ParcelamentoTool";
import { FinanciamentoVeiculoTool } from "@/components/tools/financiamento-veiculo/FinanciamentoVeiculoTool";
import { FinanciamentoVeiculosHubTool } from "@/components/tools/financiamento-veiculos/FinanciamentoVeiculosHubTool";
import { QualCarroCabeNoBolsoTool } from "@/components/tools/qual-carro-cabe-no-bolso/QualCarroCabeNoBolsoTool";
import { EntradaFinanciamentoVeiculoTool } from "@/components/tools/entrada-financiamento-veiculo/EntradaFinanciamentoVeiculoTool";
import { ComparadorPrazosFinanciamentoTool } from "@/components/tools/comparador-prazos-financiamento/ComparadorPrazosFinanciamentoTool";
import { EntradaMaiorXMenorFinanciamentoTool } from "@/components/tools/entrada-maior-x-menor-financiamento/EntradaMaiorXMenorFinanciamentoTool";
import { TaxaJurosFinanciamentoVeiculoTool } from "@/components/tools/taxa-juros-financiamento-veiculo/TaxaJurosFinanciamentoVeiculoTool";
import { FinanciamentoXAVistaTool } from "@/components/tools/financiamento-x-a-vista/FinanciamentoXAVistaTool";
import { ParcelaMaximaPelaRendaTool } from "@/components/tools/parcela-maxima-pela-renda/ParcelaMaximaPelaRendaTool";
import { ComparadorPropostasFinanciamentoTool } from "@/components/tools/comparador-propostas-financiamento/ComparadorPropostasFinanciamentoTool";
import { AntecipacaoParcelasFinanciamentoTool } from "@/components/tools/antecipacao-parcelas-financiamento/AntecipacaoParcelasFinanciamentoTool";
import { CetEstimadoFinanciamentoTool } from "@/components/tools/cet-estimado-financiamento/CetEstimadoFinanciamentoTool";
import { FinanciamentoXConsorcioTool } from "@/components/tools/financiamento-x-consorcio/FinanciamentoXConsorcioTool";
import { CustoMensalCarroTool } from "@/components/tools/custo-mensal-carro/CustoMensalCarroTool";
import { SavingsGoalTool } from "@/components/tools/savings-goal/SavingsGoalTool";
import { NetSalaryTool } from "@/components/tools/net-salary/NetSalaryTool";
import { VacationTool } from "@/components/tools/vacation/VacationTool";
import { ThirteenthSalaryTool } from "@/components/tools/thirteenth-salary/ThirteenthSalaryTool";
import { EmployeeCostTool } from "@/components/tools/employee-cost/EmployeeCostTool";
import { SeveranceTool } from "@/components/tools/severance/SeveranceTool";
import { QrCodeTool } from "@/components/tools/qr-code/QrCodeTool";
import { NfeReaderTool } from "@/components/tools/nfe-reader/NfeReaderTool";
import { QuoteTool } from "@/components/tools/quote/QuoteTool";
import { CpfGeneratorTool } from "@/components/tools/cpf-generator/CpfGeneratorTool";
import { CnpjGeneratorTool } from "@/components/tools/cnpj-generator/CnpjGeneratorTool";
import { CreditCardGeneratorTool } from "@/components/tools/credit-card-generator/CreditCardGeneratorTool";
import { PisPasepGeneratorTool } from "@/components/tools/pis-pasep-generator/PisPasepGeneratorTool";
import { RenavamGeneratorTool } from "@/components/tools/renavam-generator/RenavamGeneratorTool";
import { CnhGeneratorTool } from "@/components/tools/cnh-generator/CnhGeneratorTool";
import { VoterIdGeneratorTool } from "@/components/tools/voter-id-generator/VoterIdGeneratorTool";
import { LicensePlateGeneratorTool } from "@/components/tools/license-plate-generator/LicensePlateGeneratorTool";
import { PasswordGeneratorTool } from "@/components/tools/password-generator/PasswordGeneratorTool";
import { RandomNumberGeneratorTool } from "@/components/tools/random-number-generator/RandomNumberGeneratorTool";
import { NumberDrawTool } from "@/components/tools/number-draw/NumberDrawTool";
import { NameGeneratorTool } from "@/components/tools/name-generator/NameGeneratorTool";
import { CepGeneratorTool } from "@/components/tools/cep-generator/CepGeneratorTool";
import { RgGeneratorTool } from "@/components/tools/rg-generator/RgGeneratorTool";
import { BankAccountGeneratorTool } from "@/components/tools/bank-account-generator/BankAccountGeneratorTool";
import { VehicleGeneratorTool } from "@/components/tools/vehicle-generator/VehicleGeneratorTool";
import { StateTaxIdGeneratorTool } from "@/components/tools/state-tax-id-generator/StateTaxIdGeneratorTool";
import { PersonGeneratorTool } from "@/components/tools/person-generator/PersonGeneratorTool";
import { CompanyGeneratorTool } from "@/components/tools/company-generator/CompanyGeneratorTool";
import { NicknameGeneratorTool } from "@/components/tools/nickname-generator/NicknameGeneratorTool";
import { FancyTextGeneratorTool } from "@/components/tools/fancy-text-generator/FancyTextGeneratorTool";
import { SymbolPickerTool } from "@/components/tools/symbol-picker/SymbolPickerTool";
import { LoremIpsumGeneratorTool } from "@/components/tools/lorem-ipsum-generator/LoremIpsumGeneratorTool";
import { ResumeBuilderTool } from "@/components/tools/resume-builder/ResumeBuilderTool";
import { CertificateRegistryGeneratorTool } from "@/components/tools/certificate-registry-generator/CertificateRegistryGeneratorTool";
import { PlaceholderImageGeneratorTool } from "@/components/tools/placeholder-image-generator/PlaceholderImageGeneratorTool";
import { ValidadorCpfTool } from "@/components/tools/validador-cpf/ValidadorCpfTool";
import { ValidadorCnpjTool } from "@/components/tools/validador-cnpj/ValidadorCnpjTool";
import { ValidadorCartaoCreditoTool } from "@/components/tools/validador-cartao-credito/ValidadorCartaoCreditoTool";
import { ValidadorContaBancariaTool } from "@/components/tools/validador-conta-bancaria/ValidadorContaBancariaTool";
import { ValidadorCertidoesTool } from "@/components/tools/validador-certidoes/ValidadorCertidoesTool";
import { ValidadorCnhTool } from "@/components/tools/validador-cnh/ValidadorCnhTool";
import { ValidadorPisPasepTool } from "@/components/tools/validador-pis-pasep/ValidadorPisPasepTool";
import { ValidadorRenavamTool } from "@/components/tools/validador-renavam/ValidadorRenavamTool";
import { ValidadorRgTool } from "@/components/tools/validador-rg/ValidadorRgTool";
import { ValidadorTituloEleitorTool } from "@/components/tools/validador-titulo-eleitor/ValidadorTituloEleitorTool";
import { ValidadorInscricaoEstadualTool } from "@/components/tools/validador-inscricao-estadual/ValidadorInscricaoEstadualTool";
import { NumeroDoBancoTool } from "@/components/tools/numero-do-banco/NumeroDoBancoTool";
import { CorretorOrtograficoTool } from "@/components/tools/corretor-ortografico/CorretorOrtograficoTool";
import { OrdemAlfabeticaTool } from "@/components/tools/ordem-alfabetica/OrdemAlfabeticaTool";
import { ContadorCaracteresTool } from "@/components/tools/contador-caracteres/ContadorCaracteresTool";
import { ContadorOcorrenciaPalavraTool } from "@/components/tools/contador-ocorrencia-palavra/ContadorOcorrenciaPalavraTool";
import { LegibilidadeTool } from "@/components/tools/legibilidade/LegibilidadeTool";
import { TextoParaHtmlTool } from "@/components/tools/texto-para-html/TextoParaHtmlTool";
import { CortarTextosTool } from "@/components/tools/cortar-textos/CortarTextosTool";
import { DividirStringTool } from "@/components/tools/dividir-string/DividirStringTool";
import { InformacoesCaractereTool } from "@/components/tools/informacoes-caractere/InformacoesCaractereTool";
import { InverterTextoTool } from "@/components/tools/inverter-texto/InverterTextoTool";
import { MaiusculasMinusculasTool } from "@/components/tools/maiusculas-minusculas/MaiusculasMinusculasTool";
import { NumeroPorExtensoTool } from "@/components/tools/numero-por-extenso/NumeroPorExtensoTool";
import { RemoverAcentosTool } from "@/components/tools/remover-acentos/RemoverAcentosTool";
import { RemoverQuebrasLinhaTool } from "@/components/tools/remover-quebras-linha/RemoverQuebrasLinhaTool";
import { MeuIpTool } from "@/components/tools/meu-ip/MeuIpTool";
import { MeuNavegadorTool } from "@/components/tools/meu-navegador/MeuNavegadorTool";
import { MeuSistemaOperacionalTool } from "@/components/tools/meu-sistema-operacional/MeuSistemaOperacionalTool";
import { MergePdfsTool } from "@/components/tools/pdf-merge/MergePdfsTool";
import { SplitPdfTool } from "@/components/tools/pdf-split/SplitPdfTool";
import { RotatePdfTool } from "@/components/tools/pdf-rotate/RotatePdfTool";
import { JpgToPdfTool } from "@/components/tools/jpg-to-pdf/JpgToPdfTool";
import { PdfToJpgTool } from "@/components/tools/pdf-to-jpg/PdfToJpgTool";
import { WatermarkPdfTool } from "@/components/tools/pdf-watermark/WatermarkPdfTool";
import { PdfDocumentConverterTool } from "@/components/tools/pdf-document-converter/PdfDocumentConverterTool";
import { OfficeToPdfTool } from "@/components/tools/office-to-pdf/OfficeToPdfTool";
import { PdfEditorTool } from "@/components/tools/pdf-editor/PdfEditorTool";
import { PdfSignTool } from "@/components/tools/pdf-sign/PdfSignTool";
import { HtmlToPdfTool } from "@/components/tools/html-to-pdf/HtmlToPdfTool";
import { PdfSecurityTool } from "@/components/tools/pdf-security/PdfSecurityTool";

/**
 * Registro central que liga o id de uma ferramenta (data/tools.ts) ao
 * componente real que implementa seu cálculo/funcionalidade.
 *
 * Ferramentas sem entrada aqui continuam mostrando o aviso "Em breve" (ver
 * ComingSoonNotice em ToolPageTemplate), mesmo que o status no catálogo já
 * esteja "ativo" — evita que uma nova ferramenta seja publicada antes de seu
 * componente existir. Esta é a única alteração necessária em
 * app/utilitarios/[categoria]/[ferramenta]/page.tsx para plugar uma nova
 * calculadora (PROMPT MESTRE, seção 2).
 */
export const toolComponents: Record<string, ComponentType> = {
  "gerador-recibo": ReceiptTool,
  "juros-compostos": CompoundInterestTool,
  // Chave = tool.id (não o slug): o id desta ferramenta continua
  // "sac-x-price" mesmo após o slug/nome terem sido atualizados na ETAPA 4
  // para /utilitarios/financeiro/financiamento-sac-price (ver comentário em
  // data/tools.ts) — auditoria da ETAPA 4 encontrou esta chave errada
  // (estava como "financiamento-sac-price", divergindo de tool.id e
  // deixando a página real sem o componente).
  "sac-x-price": FinancingTool,
  porcentagem: PercentageTool,
  markup: MarkupTool,
  "margem-de-lucro": ProfitMarginTool,
  "dias-uteis": BusinessDaysTool,
  "divisao-de-despesas": BillSplitTool,
  "hora-extra": OvertimeTool,
  parcelamento: ParcelamentoTool,
  "financiamento-veiculo": FinanciamentoVeiculoTool,
  // Cluster "Financiamento de Veículos" — hub + ferramentas já implementadas
  // deste lote. As demais ferramentas do cluster (ver data/tools.ts,
  // VEHICLE_FINANCING_CLUSTER_TOOL_IDS) continuam "em-breve" até serem
  // implementadas em lotes seguintes.
  "financiamento-veiculos": FinanciamentoVeiculosHubTool,
  "qual-carro-cabe-no-bolso": QualCarroCabeNoBolsoTool,
  "entrada-financiamento-veiculo": EntradaFinanciamentoVeiculoTool,
  "comparador-prazos-financiamento": ComparadorPrazosFinanciamentoTool,
  "entrada-maior-x-menor-financiamento": EntradaMaiorXMenorFinanciamentoTool,
  "taxa-juros-financiamento-veiculo": TaxaJurosFinanciamentoVeiculoTool,
  "financiamento-x-a-vista": FinanciamentoXAVistaTool,
  "parcela-maxima-pela-renda": ParcelaMaximaPelaRendaTool,
  "comparador-propostas-financiamento": ComparadorPropostasFinanciamentoTool,
  "antecipacao-parcelas-financiamento": AntecipacaoParcelasFinanciamentoTool,
  "cet-estimado-financiamento": CetEstimadoFinanciamentoTool,
  "financiamento-x-consorcio": FinanciamentoXConsorcioTool,
  "custo-mensal-carro": CustoMensalCarroTool,
  "quanto-guardar-por-mes": SavingsGoalTool,
  "salario-liquido": NetSalaryTool,
  "calculadora-ferias": VacationTool,
  "decimo-terceiro": ThirteenthSalaryTool,
  "custo-funcionario": EmployeeCostTool,
  "calculadora-rescisao": SeveranceTool,
  "qr-code": QrCodeTool,
  "leitor-xml-nfe": NfeReaderTool,
  "gerador-orcamento": QuoteTool,
  "gerador-cpf": CpfGeneratorTool,
  "gerador-cnpj": CnpjGeneratorTool,
  "gerador-cartao-credito": CreditCardGeneratorTool,
  // FASE B: geradores com algoritmo de dígito verificador real.
  "gerador-pis-pasep": PisPasepGeneratorTool,
  "gerador-renavam": RenavamGeneratorTool,
  "gerador-cnh": CnhGeneratorTool,
  "gerador-titulo-eleitor": VoterIdGeneratorTool,
  "gerador-placa-veiculo": LicensePlateGeneratorTool,
  "gerador-senha": PasswordGeneratorTool,
  "gerador-numeros-aleatorios": RandomNumberGeneratorTool,
  "sorteador-numeros": NumberDrawTool,
  // FASE C: geradores de dados fictícios base.
  "gerador-nomes": NameGeneratorTool,
  "gerador-cep": CepGeneratorTool,
  "gerador-rg": RgGeneratorTool,
  "gerador-conta-bancaria": BankAccountGeneratorTool,
  "gerador-veiculo": VehicleGeneratorTool,
  "gerador-inscricao-estadual": StateTaxIdGeneratorTool,
  // FASE D: geradores compostos e utilidades de texto.
  "gerador-pessoas": PersonGeneratorTool,
  "gerador-empresas": CompanyGeneratorTool,
  "gerador-nicks": NicknameGeneratorTool,
  "gerador-letras-diferentes": FancyTextGeneratorTool,
  "simbolos-para-copiar": SymbolPickerTool,
  "gerador-lorem-ipsum": LoremIpsumGeneratorTool,
  "gerador-curriculo": ResumeBuilderTool,
  "gerador-certidao": CertificateRegistryGeneratorTool,
  "gerador-imagem": PlaceholderImageGeneratorTool,

  // VALIDADORES
  "validador-cpf": ValidadorCpfTool,
  "validador-cnpj": ValidadorCnpjTool,
  "validador-cartao-credito": ValidadorCartaoCreditoTool,
  "validador-conta-bancaria": ValidadorContaBancariaTool,
  "validador-certidoes": ValidadorCertidoesTool,
  "validador-cnh": ValidadorCnhTool,
  "validador-pis-pasep": ValidadorPisPasepTool,
  "validador-renavam": ValidadorRenavamTool,
  "validador-rg": ValidadorRgTool,
  "validador-titulo-eleitor": ValidadorTituloEleitorTool,
  "validador-inscricao-estadual": ValidadorInscricaoEstadualTool,

  // UTILIDADES (novo, adicionado à categoria "outros" existente)
  "numero-do-banco": NumeroDoBancoTool,

  // PDF
  "unir-pdf": MergePdfsTool,
  "redimensionar-imagem": () => <ImageTool toolId="redimensionar-imagem" />,
  "comprimir-imagem": () => <ImageTool toolId="comprimir-imagem" />,
  "converter-imagem": () => <ImageTool toolId="converter-imagem" />,
  "formatar-json": JsonTool,
  "comparar-textos": TextCompareTool,
  "criar-extrair-zip": ZipTool,
  "extrair-audio-video": () => <MediaExtractTool mode="audio" />,
  "extrair-quadros-video": () => <MediaExtractTool mode="frame" />,
  "analisar-csv": CsvTool,
  "gerador-cobranca": () => <QuoteTool charge />,
  "organizar-pdf": PdfOrganizerTool,
  "dividir-pdf": SplitPdfTool,
  "girar-pdf": RotatePdfTool,
  "jpg-para-pdf": JpgToPdfTool,
  "pdf-para-jpg": PdfToJpgTool,
  "marca-dagua": WatermarkPdfTool,
  "comprimir-pdf": () => <PdfDocumentConverterTool mode="compress" />,
  "pdf-para-word": () => <PdfDocumentConverterTool mode="word" />,
  "pdf-para-powerpoint": () => <PdfDocumentConverterTool mode="powerpoint" />,
  "pdf-para-excel": () => <PdfDocumentConverterTool mode="excel" />,
  "word-para-pdf": () => <OfficeToPdfTool mode="word" />,
  "powerpoint-para-pdf": () => <OfficeToPdfTool mode="powerpoint" />,
  "excel-para-pdf": () => <OfficeToPdfTool mode="excel" />,
  "editar-pdf": PdfEditorTool,
  "assinar-pdf": PdfSignTool,
  "html-para-pdf": HtmlToPdfTool,
  "desbloquear-pdf": () => <PdfSecurityTool mode="unlock" />,
  "proteger-pdf": () => <PdfSecurityTool mode="protect" />,

  // FUNÇÕES STRING
  "corretor-ortografico": CorretorOrtograficoTool,
  "ordem-alfabetica": OrdemAlfabeticaTool,
  "contador-caracteres": ContadorCaracteresTool,
  "contador-ocorrencia-palavra": ContadorOcorrenciaPalavraTool,
  legibilidade: LegibilidadeTool,
  "texto-para-html": TextoParaHtmlTool,
  "cortar-textos": CortarTextosTool,
  "dividir-string": DividirStringTool,
  "informacoes-caractere": InformacoesCaractereTool,
  "inverter-texto": InverterTextoTool,
  "maiusculas-minusculas": MaiusculasMinusculasTool,
  "numero-por-extenso": NumeroPorExtensoTool,
  "remover-acentos": RemoverAcentosTool,
  "remover-quebras-linha": RemoverQuebrasLinhaTool,

  // REDE E INTERNET
  "meu-ip": MeuIpTool,
  "meu-navegador": MeuNavegadorTool,
  "meu-sistema-operacional": MeuSistemaOperacionalTool,

  // CONVERSOR BASE64 (19 ferramentas, mesmo componente com configurações diferentes)
  ...base64ToolComponents,
};
