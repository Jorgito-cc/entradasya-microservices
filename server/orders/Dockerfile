# Imagen base de compilación
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build

# Preparar la aplicación
WORKDIR /src
COPY EntradasYa.Orders.csproj packages.lock.json ./
RUN dotnet restore --locked-mode
COPY Program.cs appsettings.json ./
COPY Application/ ./Application/
COPY Domain/ ./Domain/
COPY Infrastructure/ ./Infrastructure/
RUN dotnet publish -c Release --no-restore -o /out

# Configuración de ejecución
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out/ ./
ENV HOST=0.0.0.0 PORT=8003
EXPOSE 8003
USER $APP_UID
CMD ["dotnet", "EntradasYa.Orders.dll"]
