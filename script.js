// Configuração do mapa com "travas" para evitar bugs de imagem
const map = L.map('map', {
    zoomControl: false,
    fadeAnimation: false, // Desativa animações que bugam o print
    zoomAnimation: false,
    markerZoomAnimation: false,
    preferCanvas: true // Performance para 5k municípios
}).setView([-15.78, -50.93], 4);

// Troque a URL do TileLayer por esta:
L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    crossOrigin: true
}).addTo(map);

let geojsonLayer;
let baseDados = [];
let marcados = {}; 
let exibirContornos = true;

let categorias = [
    { id: 'morei', nome: 'Morei', cor: '#FF69B4' },
    { id: 'visitei', nome: 'Visitei', cor: '#2ecc71' },
    { id: 'passei', nome: 'Passei', cor: '#3498db' }
];

fetch('municipios.json')
    .then(r => r.json())
    .then(data => {
        baseDados = data.features;
        const datalist = document.getElementById('cidades');
        
        // Preenche o datalist (isso você já faz e está ótimo)
        data.features.forEach(f => {
            let opt = document.createElement('option');
            opt.value = `${f.properties.NM_MUN} - ${f.properties.SIGLA_UF}`;
            datalist.appendChild(opt);
        });

        // Configura a camada GeoJSON com INTERATIVIDADE
        geojsonLayer = L.geoJson(data, { 
            style: aplicarEstilo,
            onEachFeature: function (feature, layer) {
                // 1. HOVER (O nome aparece ao passar o mouse)
                layer.bindTooltip(`${feature.properties.NM_MUN} - ${feature.properties.SIGLA_UF}`, {
                    sticky: true, // A etiqueta segue o cursor
                    opacity: 0.9
                });

                // 2. CLIQUE (Abre a caixinha com detalhes)
                layer.on('click', function (e) {
                    const id = feature.properties.CD_MUN;
                    const nome = feature.properties.NM_MUN;
                    const uf = feature.properties.SIGLA_UF;
                    
                    // Verifica se já está marcada para mostrar a categoria atual
                    const status = marcados[id] ? 
                        `<br><b>Status:</b> ${categorias.find(c => c.id === marcados[id].catId).nome}` : 
                        '<br><i>Ainda não marcado</i>';

                    const popupContent = `
                        <div style="text-align:center; font-family: sans-serif; min-width: 150px;">
                            <h4 style="margin:0 0 5px 0;">${nome} - ${uf}</h4>
                            <small style="color:#666;">Cód. IBGE: ${id}</small>
                            ${status}
                            <hr style="margin: 10px 0; border: 0; border-top: 1px solid #ddd;">
                            <button onclick="marcarViaMapa('${id}')" 
                                    style="background:#27ae60; color:white; border:none; padding:6px 10px; border-radius:4px; cursor:pointer; width:100%;">
                                Marcar Agora
                            </button>
                        </div>
                    `;

                    L.popup()
                        .setLatLng(e.latlng)
                        .setContent(popupContent)
                        .openOn(map);
                });
            }
        }).addTo(map);

        atualizarInterfaceCategorias();
        // Carrega o que estava salvo no localStorage após o mapa estar pronto
        if (typeof carregar === "function") carregar(); 
    })
    .catch(err => console.error("Erro ao carregar municípios", err));

// Função auxiliar para o botão do Popup funcionar
function marcarViaMapa(id) {
    const catId = document.getElementById('selectStatus').value;
    marcados[id] = { catId };
    
    geojsonLayer.setStyle(aplicarEstilo);
    atualizarInterfaceCategorias();
    if (typeof salvar === "function") salvar();
    map.closePopup();
}

function normalizarTexto(texto) {
    return texto
        .toLowerCase()                   // Passa para minúsculo (case insensitive)
        .normalize("NFD")                // Decompõe caracteres acentuados (ex: 'ã' vira 'a' + '~')
        .replace(/[\u0300-\u036f]/g, ""); // Remove os símbolos de acento que sobraram
}

function aplicarEstilo(feature) {
    const id = feature.properties.CD_MUN;
    const info = marcados[id];
    const cat = categorias.find(c => c.id === info?.catId);

    if (cat) {
        return {
            fillColor: cat.cor,
            fillOpacity: 0.5, // REDUZIDO: Agora dá para ver o mapa atrás
            color: exibirContornos ? '#333' : 'transparent',
            weight: exibirContornos ? 0.8 : 0
        };
    }

    return {
        fillColor: 'transparent', // Deixa o fundo original do mapa aparecer
        color: exibirContornos ? '#bdc3c7' : 'transparent',
        weight: exibirContornos ? 0.3 : 0,
        fillOpacity: 0
    };
}

function atualizarInterfaceCategorias() {
    const listaUI = document.getElementById('listaCategoriasUI');
    const select = document.getElementById('selectStatus');
    const valorGuardado = select.value;

    listaUI.innerHTML = '';
    select.innerHTML = '';

    categorias.forEach(cat => {
        // Filtramos quais cidades pertencem a esta categoria
        const cidadesNestaCat = Object.keys(marcados).filter(id => marcados[id].catId === cat.id);
        const totalCidades = cidadesNestaCat.length;

        // Preenche o Select
        let opt = document.createElement('option');
        opt.value = cat.id; opt.innerText = cat.nome;
        select.appendChild(opt);

        // Criar o Card na Legenda com Lista Expansível
        let div = document.createElement('div');
        div.className = 'cat-card';
        div.style.flexDirection = 'column'; // Ajuste para a lista caber embaixo
        div.style.alignItems = 'stretch';

        div.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div class="color-wrapper" title="Mudar cor">
                        <input type="color" value="${cat.cor}" onchange="mudarCorCat('${cat.id}', this.value)">
                        <div class="color-circle" style="background: ${cat.cor}"></div>
                    </div>
                    <div style="display: flex; flex-direction: column;">
                        <span style="font-size: 0.9rem; font-weight: 600;">${cat.nome}</span>
                    </div>
                </div>
                <button class="btn-del" onclick="removerCategoria('${cat.id}')">×</button>
            </div>

            <details style="margin-top: 8px; font-size: 0.8rem;">
                <summary style="cursor: pointer; color: #888; outline: none;">
                    ${totalCidades} municípios (ver lista)
                </summary>
                <div class="lista-cidades-detalhe" style="max-height: 150px; overflow-y: auto; margin-top: 5px; background: #1a1a1a; padding: 5px; border-radius: 4px;">
                    ${cidadesNestaCat.map(id => {
                        // Buscamos o nome da cidade na baseDados usando o ID (CD_MUN)
                        const mun = baseDados.find(f => f.properties.CD_MUN === id);
                        const nomeExibicao = mun ? `${mun.properties.NM_MUN} - ${mun.properties.SIGLA_UF}` : id;
                        
                        return `
                            <div style="display: flex; justify-content: space-between; padding: 2px 0; border-bottom: 1px solid #333;">
                                <span>${nomeExibicao}</span>
                                <span onclick="removerCidade('${id}')" style="color: #ff4d4d; cursor: pointer; padding: 0 5px;">×</span>
                            </div>
                        `;
                    }).join('') || '<div style="color: #555; padding: 5px;">Nenhuma cidade marcada</div>'}
                </div>
            </details>
        `;
        listaUI.appendChild(div);
    });

    select.value = valorGuardado;
}

function removerCidade(id) {
    // 1. Buscamos o objeto da cidade na nossa base de dados (GeoJSON)
    const mun = baseDados.find(f => f.properties.CD_MUN === id);
    
    // 2. Criamos o nome formatado (ou um fallback caso não ache)
    const nomeCidade = mun ? `${mun.properties.NM_MUN} - ${mun.properties.SIGLA_UF}` : "esta cidade";

    // 3. Agora o confirm usa o nome real!
    if (confirm(`Deseja remover ${nomeCidade} do seu mapa?`)) {
        delete marcados[id]; 
        
        // 4. Atualiza o mapa (tira a cor)
        geojsonLayer.setStyle(aplicarEstilo); 
        
        // 5. Atualiza a lista lateral (o contador e a sanfona)
        atualizarInterfaceCategorias(); 
        
        // Se estiver usando o salvamento automático:
        // salvar(); 
    }
}

//function addCategoria() {
//    const nome = document.getElementById('novaCatNome').value;
//    const cor = document.getElementById('novaCatCor').value;
//    if (!nome) return;
//    const id = nome.toLowerCase().replace(/\s/g, '-');
//    categorias.push({ id, nome, cor });
//    document.getElementById('novaCatNome').value = '';
//    atualizarInterfaceCategorias();
//}

function addCategoria() {
    const inputNome = document.getElementById('novaCatNome'); // Pegamos o elemento todo
    const nome = inputNome.value;
    const cor = document.getElementById('novaCatCor').value;

    if (!nome) return;

    const id = nome.toLowerCase().replace(/\s/g, '-');
    categorias.push({ id, nome, cor });

    inputNome.value = ''; // Limpa o texto
    inputNome.focus();    // MÁGICA: O cursor volta para lá sozinho!

    atualizarInterfaceCategorias();
}

function mudarCorCat(id, novaCor) {
    // 1. Localiza a categoria correta no seu array de objetos
    const cat = categorias.find(c => c.id === id);
    
    if (cat) { 
        // 2. Atualiza o valor hexadecimal da cor
        cat.cor = novaCor; 
        
        // 3. Manda o Leaflet "repintar" todos os polígonos
        // O aplicarEstilo será chamado para cada cidade, lendo a cor nova
        geojsonLayer.setStyle(aplicarEstilo); 
        
        // 4. Salva a nova preferência no navegador
        salvar(); 
        
        // 5. Atualiza o "pontinho" colorido na barra lateral
        atualizarInterfaceCategorias(); 
    }
}

function removerCategoria(id) {
    categorias = categorias.filter(c => c.id !== id);
    for (let m in marcados) { if (marcados[m].catId === id) delete marcados[m]; }
    atualizarInterfaceCategorias();
    geojsonLayer.setStyle(aplicarEstilo);
}

function alternarContornos() {
    exibirContornos = document.getElementById('checkContornos').checked;
    geojsonLayer.setStyle(aplicarEstilo);
}

function popularDatalist() {
    const datalist = document.getElementById('cidades');
    datalist.innerHTML = ''; // Garante que está vazio

    // Criamos as opções para o autocomplete
    baseDados.forEach(f => {
        const nomeFormatado = `${f.properties.NM_MUN} - ${f.properties.SIGLA_UF}`;
        const option = document.createElement('option');
        option.value = nomeFormatado;
        datalist.appendChild(option);
    });
}

document.getElementById('campoBusca').addEventListener('keydown', function(e) {
    // 1. Lógica do TAB: Autocompletar se houver apenas uma opção
    if (e.key === 'Tab') {
        const busca = normalizarTexto(this.value);
        if (busca.length < 2) return; 

        const sugestoes = baseDados.filter(f => {
            const nomeCompleto = `${f.properties.NM_MUN} - ${f.properties.SIGLA_UF}`;
            return normalizarTexto(nomeCompleto).startsWith(busca);
        });

        if (sugestoes.length === 1) {
            e.preventDefault(); // Não pula de campo
            const mun = sugestoes[0];
            this.value = `${mun.properties.NM_MUN} - ${mun.properties.SIGLA_UF}`;
            // Dica: Não rodamos o marcar() aqui para você conferir se é essa cidade mesmo
        }
    }

    // 2. Lógica do ENTER: Se o campo estiver preenchido, já marca no mapa
    if (e.key === 'Enter') {
        if (this.value.trim() !== "") {
            marcar();
        }
    }
});

function marcar() {
    const buscaRaw = document.getElementById('campoBusca').value;
    const catId = document.getElementById('selectStatus').value;
    
    // Normalizamos a busca do usuário
    const buscaLimpa = normalizarTexto(buscaRaw);

    // Procuramos na base usando a mesma normalização
    const mun = baseDados.find(f => {
        const nomeCompleto = `${f.properties.NM_MUN} - ${f.properties.SIGLA_UF}`;
        return normalizarTexto(nomeCompleto) === buscaLimpa;
    });

    if (mun) {
        marcados[mun.properties.CD_MUN] = { catId };
        geojsonLayer.setStyle(aplicarEstilo);
        atualizarInterfaceCategorias();
        salvar(); // Salva a nova marcação

        // Feedback visual de sucesso: limpa o campo e foca nele
        document.getElementById('campoBusca').value = '';
        document.getElementById('campoBusca').focus();
        
        // Centraliza no mapa
        const camada = geojsonLayer.getLayers().find(l => l.feature.properties.CD_MUN === mun.properties.CD_MUN);
        if (camada) map.fitBounds(camada.getBounds(), { padding: [100, 100], maxZoom: 8 });
    } else {
        alert("Município não encontrado. Verifique se o nome está correto na lista.");
    }
}
function exportarPNG() {
    // 1. Selecionamos apenas o elemento do mapa
    const mapaElemento = document.getElementById('map');
    
    // 2. Escondemos os controles do Leaflet (Zoom + e -) para o print sair limpo
    const zoomControl = document.querySelector('.leaflet-control-zoom');
    if (zoomControl) zoomControl.style.visibility = 'hidden';

    // 3. Usamos o html2canvas para capturar
    html2canvas(mapaElemento, {
        useCORS: true, // Vital para carregar os tiles (mapa de fundo) de servidores externos
        allowTaint: false,
        backgroundColor: '#111' // Cor de fundo caso haja transparência
    }).then(canvas => {
        // 4. Cria o link de download
        const link = document.createElement('a');
        link.download = `meu-atlas-brasil-${new Date().toLocaleDateString()}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();

        // 5. Mostra o zoom de volta
        if (zoomControl) zoomControl.style.visibility = 'visible';
    }).catch(err => {
        console.error("Erro ao exportar:", err);
        alert("Não foi possível gerar a imagem. Tente usar o PrintScreen.");
    });
}

function resetarMapa() {
    if (confirm("Tem certeza? Isso vai apagar todas as cidades marcadas!")) {
        marcados = {}; // Limpa o objeto de dados
        localStorage.removeItem('meuAtlasDados'); // Limpa o banco de dados do navegador
        geojsonLayer.setStyle(aplicarEstilo); // Reseta as cores no mapa
        atualizarInterfaceCategorias(); // Limpa a lista na lateral
        alert("Mapa resetado com sucesso.");
    }
}

function salvar() {
    const dados = {
        categorias: categorias,
        marcados: marcados
    };
    localStorage.setItem('meuAtlasDados', JSON.stringify(dados));
    console.log("Dados salvos automaticamente!");
}

function carregar() {
    const salvo = localStorage.getItem('meuAtlasDados');
    if (salvo) {
        const dados = JSON.parse(salvo);
        categorias = dados.categorias;
        marcados = dados.marcados;
        
        // Atualiza o mapa e a interface com o que foi carregado
        geojsonLayer.setStyle(aplicarEstilo);
        atualizarInterfaceCategorias();
    }
}

function exportarDados() {
    const dadosParaExportar = {
        categorias: categorias,
        marcados: marcados,
        dataExportacao: new Date().toISOString()
    };
    
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dadosParaExportar, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "meu_atlas_brasil.json");
    document.body.appendChild(downloadAnchorNode); 
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
}

function importarDados(event) {
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const dadosImportados = JSON.parse(e.target.result);
            
            if (dadosImportados.categorias && dadosImportados.marcados) {
                if (confirm("Isso irá substituir seu mapa atual. Deseja continuar?")) {
                    categorias = dadosImportados.categorias;
                    marcados = dadosImportados.marcados;
                    
                    // Salva no localStorage para não perder a importação
                    salvar();
                    
                    // Atualiza tudo na tela
                    geojsonLayer.setStyle(aplicarEstilo);
                    atualizarInterfaceCategorias();
                    alert("Dados importados com sucesso!");
                }
            } else {
                alert("Arquivo inválido!");
            }
        } catch (err) {
            alert("Erro ao ler o arquivo JSON.");
        }
    };
    reader.readAsText(event.target.files[0]);
}

    

// Chame a função carregar no final do seu arquivo JS ou no window.onload
carregar();